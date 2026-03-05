/**
 * CTB File Processor - Versão Simplificada (Front-end)
 *
 * Lógica de negócio CORRIGIDA:
 * 1. Lê arquivo do mês anterior e mapeia saldos finais por conta;fonte;composeSaldo
 * 2. Consolida movimentações 99 existentes (máximo uma 1;99 e uma 2;99 por conta;fonte)
 * 3. Identifica divergências de saldo inicial:
 *    - saldo_inicial_original = saldo inicial do mês atual (conforme arquivo)
 *    - saldo_final_anterior = saldo final do mês anterior
 *    - Diferença = saldo_inicial_original - saldo_final_anterior
 *    - Se diferença > 0 → entrada (movType = "1") com valor = diferença
 *    - Se diferença < 0 → saída (movType = "2") com valor = |diferença|
 * 4. Processa arquivo:
 *    - Corrige saldo inicial da linha 20 para o saldo final do mês anterior
 *    - Remove linhas 99 duplicadas
 *    - Adiciona linhas 99 consolidadas com ajustes aplicados
 *    - Cria novas linhas 99 para ajustes sem movimentação existente
 */

interface CTBRecord {
  type: string;
  orgao?: string;
  conta: string;
  fonte: string;
  composeSaldo: string;
  saldoInicial?: string;
  saldoFinal?: string;
  movId?: string;
  movType?: string;
  characteristic?: string;
  description?: string;
  value?: string;
  rawLine: string;
}

interface Adjustment {
  conta: string;
  fonte: string;
  composeSaldo: string;
  saldoFinalAnterior: string;
  saldoInicialOriginal: string;
  difference: string;
  /** "1" = entrada, "2" = saída */
  movType: string;
}

interface ProcessResult {
  processedContent: string;
  adjustments: Adjustment[];
  error?: string;
}

function parseNumber(value: string): number {
  if (!value) return 0;
  return parseFloat(value.replace(",", "."));
}

function formatNumber(value: number): string {
  return value.toFixed(2).replace(".", ",");
}

function parseRecord(line: string): CTBRecord | null {
  const parts = line.split(";");

  if (parts[0] === "20") {
    return {
      type: "20",
      orgao: parts[1],
      conta: parts[2],
      fonte: parts[3],
      composeSaldo: parts[4],
      saldoInicial: parts[5],
      saldoFinal: parts[6],
      rawLine: line,
    };
  } else if (parts[0] === "21") {
    return {
      type: "21",
      conta: parts[1],
      fonte: parts[2],
      movId: parts[3],
      movType: parts[4],
      characteristic: parts[5],
      description: parts[6],
      composeSaldo: parts[7],
      value: parts[8],
      rawLine: line,
    };
  }

  return null;
}

function buildRecordLine(record: CTBRecord): string {
  if (record.type === "20") {
    return `20;${record.orgao};${record.conta};${record.fonte};${record.composeSaldo};${record.saldoInicial};${record.saldoFinal}`;
  } else if (record.type === "21") {
    return `21;${record.conta};${record.fonte};${record.movId};${record.movType};${record.characteristic};${record.description};${record.composeSaldo};${record.value}; ; ; ; `;
  }
  return record.rawLine;
}

function generateMovId(): string {
  return Math.floor(Math.random() * 10000000).toString();
}

export function processCTBFiles(
  previousContent: string,
  currentContent: string
): ProcessResult {
  try {
    const previousLines = previousContent.split("\n").filter((l) => l.trim());
    const currentLines = currentContent.split("\n").filter((l) => l.trim());

    // Mapeia saldos finais do mês anterior
    const previousBalances: Map<string, string> = new Map();

    for (const line of previousLines) {
      const record = parseRecord(line);
      if (record && record.type === "20") {
        const key = `${record.conta};${record.fonte};${record.composeSaldo}`;
        previousBalances.set(key, record.saldoFinal || "0");
      }
    }

    // Consolida movimentações 99 existentes
    const consolidatedMov99: Map<
      string,
      { movId: string; value: number; composeSaldo: string; description: string }
    > = new Map();
    const seenMov99Keys: Set<string> = new Set();

    for (const line of currentLines) {
      const record = parseRecord(line);
      if (record && record.type === "21" && record.characteristic === "99") {
        const movTypeKey = `${record.conta};${record.fonte};${record.movType}`;
        const value = parseNumber(record.value || "0");

        if (seenMov99Keys.has(movTypeKey)) {
          consolidatedMov99.get(movTypeKey)!.value += value;
        } else {
          consolidatedMov99.set(movTypeKey, {
            movId: record.movId || "",
            value,
            composeSaldo: record.composeSaldo,
            description: record.description || "",
          });
          seenMov99Keys.add(movTypeKey);
        }
      }
    }

    // Identifica divergências de saldo inicial
    const adjustments: Adjustment[] = [];

    for (const line of currentLines) {
      const record = parseRecord(line);
      if (record && record.type === "20") {
        const key = `${record.conta};${record.fonte};${record.composeSaldo}`;
        const saldoFinalAnterior = previousBalances.get(key) || "0";

        const saldoInicialOriginal = parseNumber(record.saldoInicial || "0");
        const saldoFinalAnteriorNum = parseNumber(saldoFinalAnterior);

        if (saldoInicialOriginal !== saldoFinalAnteriorNum) {
          // Diferença = saldo_inicial_original - saldo_final_anterior
          const difference = saldoInicialOriginal - saldoFinalAnteriorNum;
          // Se diferença > 0 → entrada (1), se < 0 → saída (2)
          const movType = difference > 0 ? "1" : "2";

          adjustments.push({
            conta: record.conta,
            fonte: record.fonte,
            composeSaldo: record.composeSaldo,
            saldoFinalAnterior,
            saldoInicialOriginal: record.saldoInicial || "0",
            difference: formatNumber(Math.abs(difference)),
            movType,
          });
        }
      }
    }

    // Indexa ajustes por chave
    const adjustmentsByKey: Map<string, Adjustment> = new Map();
    for (const adj of adjustments) {
      const key = `${adj.conta};${adj.fonte};${adj.composeSaldo}`;
      adjustmentsByKey.set(key, adj);
    }

    // Processa o arquivo
    const processedLines: string[] = [];
    const processedMov99Keys: Set<string> = new Set();

    for (const line of currentLines) {
      const record = parseRecord(line);

      if (record && record.type === "20") {
        // Corrige saldo inicial para o saldo final do mês anterior
        const key = `${record.conta};${record.fonte};${record.composeSaldo}`;
        const adjustment = adjustmentsByKey.get(key);

        if (adjustment) {
          record.saldoInicial = adjustment.saldoFinalAnterior;
        }

        processedLines.push(buildRecordLine(record));
      } else if (record && record.type === "21" && record.characteristic === "99") {
        const movTypeKey = `${record.conta};${record.fonte};${record.movType}`;

        if (!processedMov99Keys.has(movTypeKey)) {
          const consolidated = consolidatedMov99.get(movTypeKey)!;
          const key = `${record.conta};${record.fonte};${record.composeSaldo}`;
          const adjustment = adjustmentsByKey.get(key);

          let finalValue = consolidated.value;

          // Se existe ajuste e o tipo de movimentação bate com o ajuste,
          // soma o valor do ajuste ao valor consolidado existente
          if (adjustment && record.movType === adjustment.movType) {
            finalValue += parseNumber(adjustment.difference);
          }

          const updatedRecord: CTBRecord = {
            ...record,
            value: formatNumber(finalValue),
            movId: consolidated.movId,
          };
          processedLines.push(buildRecordLine(updatedRecord));
          processedMov99Keys.add(movTypeKey);
        }
        // Pula linhas 99 duplicadas
      } else {
        processedLines.push(line);
      }
    }

    // Adiciona movimentações 99 para ajustes sem movimentação existente
    const finalLines: string[] = [];
    const createdMov99Keys: Set<string> = new Set();

    for (const line of processedLines) {
      const record = parseRecord(line);

      finalLines.push(line);

      if (record && record.type === "20") {
        const key = `${record.conta};${record.fonte};${record.composeSaldo}`;
        const adjustment = adjustmentsByKey.get(key);

        if (adjustment) {
          const movTypeKey = `${record.conta};${record.fonte};${adjustment.movType}`;

          if (
            !consolidatedMov99.has(movTypeKey) &&
            !createdMov99Keys.has(movTypeKey)
          ) {
            const newMov: CTBRecord = {
              type: "21",
              orgao: record.orgao,
              conta: record.conta,
              fonte: record.fonte,
              movId: generateMovId(),
              movType: adjustment.movType,
              characteristic: "99",
              description: "TRANSFERENCIA FINANCEIRA",
              composeSaldo: record.composeSaldo,
              value: adjustment.difference,
              rawLine: "",
            };
            finalLines.push(buildRecordLine(newMov));
            createdMov99Keys.add(movTypeKey);
          }
        }
      }
    }

    return {
      processedContent: finalLines.join("\n"),
      adjustments,
    };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "Erro desconhecido";
    return {
      processedContent: "",
      adjustments: [],
      error: errorMessage,
    };
  }
}
