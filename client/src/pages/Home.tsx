import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useState, useRef } from "react";
import { Upload, Download, AlertCircle, CheckCircle2 } from "lucide-react";
import { processCTBFiles } from "@/lib/ctbProcessor";
import { toast } from "sonner";

export default function Home() {
  const [previousFile, setPreviousFile] = useState<File | null>(null);
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const previousFileRef = useRef<HTMLInputElement>(null);
  const currentFileRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "previous" | "current"
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      if (type === "previous") {
        setPreviousFile(file);
      } else {
        setCurrentFile(file);
      }
      setError(null);
    }
  };

  const handleProcess = async () => {
    if (!previousFile || !currentFile) {
      toast.error("Por favor, selecione ambos os arquivos");
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      const previousText = await previousFile.text();
      const currentText = await currentFile.text();

      const processedResult = processCTBFiles(previousText, currentText);

      if (processedResult.error) {
        setError(processedResult.error);
        toast.error("Erro ao processar arquivos");
      } else {
        setResult(processedResult);
        toast.success("Arquivos processados com sucesso!");
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Erro desconhecido";
      setError(errorMessage);
      toast.error("Erro ao processar arquivos");
    } finally {
      setProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!result || !result.processedContent) {
      toast.error("Nenhum resultado para baixar");
      return;
    }

    const element = document.createElement("a");
    element.setAttribute(
      "href",
      "data:text/plain;charset=utf-8," +
        encodeURIComponent(result.processedContent)
    );
    element.setAttribute("download", "CTBatual_processado.CSV");
    element.style.display = "none";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    toast.success("Arquivo baixado com sucesso!");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">
            Conciliador de Arquivos CTB
          </h1>
          <p className="text-slate-600">
            Compare e corrija automaticamente divergências de saldo entre meses
          </p>
        </div>

        {/* Main Card */}
        <Card className="p-8 shadow-lg mb-6">
          <div className="space-y-6">
            {/* File Upload Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Previous Month File */}
              <div
                className="border-2 border-dashed border-slate-300 rounded-lg p-6 hover:border-blue-400 transition-colors cursor-pointer"
                onClick={() => previousFileRef.current?.click()}
              >
                <input
                  ref={previousFileRef}
                  type="file"
                  accept=".csv,.txt"
                  onChange={(e) => handleFileSelect(e, "previous")}
                  className="hidden"
                />
                <div className="text-center">
                  <Upload className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                  <p className="font-semibold text-slate-900 mb-1">
                    Mês Anterior
                  </p>
                  <p className="text-sm text-slate-500 mb-3">
                    {previousFile ? previousFile.name : "Clique para selecionar"}
                  </p>
                  {previousFile && (
                    <div className="flex items-center justify-center text-green-600">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                  )}
                </div>
              </div>

              {/* Current Month File */}
              <div
                className="border-2 border-dashed border-slate-300 rounded-lg p-6 hover:border-blue-400 transition-colors cursor-pointer"
                onClick={() => currentFileRef.current?.click()}
              >
                <input
                  ref={currentFileRef}
                  type="file"
                  accept=".csv,.txt"
                  onChange={(e) => handleFileSelect(e, "current")}
                  className="hidden"
                />
                <div className="text-center">
                  <Upload className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                  <p className="font-semibold text-slate-900 mb-1">
                    Mês Atual
                  </p>
                  <p className="text-sm text-slate-500 mb-3">
                    {currentFile ? currentFile.name : "Clique para selecionar"}
                  </p>
                  {currentFile && (
                    <div className="flex items-center justify-center text-green-600">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Process Button */}
            <Button
              onClick={handleProcess}
              disabled={!previousFile || !currentFile || processing}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-6 text-lg font-semibold"
            >
              {processing ? "Processando..." : "Processar e Comparar"}
            </Button>

            {/* Error Message */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-red-900">Erro</p>
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              </div>
            )}

            {/* Results Section */}
            {result && !error && (
              <div className="space-y-4">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-green-900">
                        Processamento Concluído
                      </p>
                      <p className="text-sm text-green-700 mt-1">
                        {result.adjustments?.length || 0} ajustes realizados
                      </p>
                    </div>
                  </div>
                </div>

                {/* Adjustments Summary */}
                {result.adjustments && result.adjustments.length > 0 && (
                  <div className="bg-slate-50 rounded-lg p-4">
                    <p className="font-semibold text-slate-900 mb-3">
                      Resumo dos Ajustes:
                    </p>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {result.adjustments.map((adj: any, idx: number) => (
                        <div
                          key={idx}
                          className="text-sm bg-white p-3 rounded border border-slate-200"
                        >
                          <p className="font-medium text-slate-900">
                            Conta: {adj.conta} | Fonte: {adj.fonte}
                          </p>
                          <p className="text-slate-600">
                            Saldo Inicial Anterior: {adj.previousFinalBalance}
                          </p>
                          <p className="text-slate-600">
                            Saldo Inicial Atual: {adj.currentInitialBalance}
                          </p>
                          <p className="text-blue-600 font-medium">
                            Diferença: {adj.difference} →{" "}
                            {adj.movType === "2" ? (
                              <span className="text-red-600">Saída (2;99)</span>
                            ) : (
                              <span className="text-green-600">Entrada (1;99)</span>
                            )}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Download Button */}
                <Button
                  onClick={handleDownload}
                  className="w-full bg-green-600 hover:bg-green-700 text-white py-6 text-lg font-semibold"
                >
                  <Download className="w-5 h-5 mr-2" />
                  Baixar Arquivo Processado
                </Button>
              </div>
            )}
          </div>
        </Card>

        {/* Info Section */}
        <Card className="p-6 bg-blue-50 border-blue-200">
          <h3 className="font-semibold text-blue-900 mb-2">Como funciona:</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>✓ Compara saldos finais do mês anterior com saldos iniciais do mês atual</li>
            <li>✓ Identifica divergências por conta e fonte</li>
            <li>✓ Cria movimentações 99 (entrada ou saída) para corrigir os saldos</li>
            <li>✓ Consolida múltiplas movimentações 99 do mesmo tipo</li>
            <li>✓ Gera arquivo pronto para uso</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
