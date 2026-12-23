import AppHeader from "@/components/AppHeader";
import { extensionUrl } from "@/lib/extensionUrl";

export const metadata = { title: "Extensão de Pré-análise — GMN Profile" };

const steps = [
  "Baixe a pasta da extensão (peça ao suporte o arquivo .zip e descompacte).",
  "Abra chrome://extensions no Google Chrome.",
  'Ligue o "Modo do desenvolvedor" (canto superior direito).',
  'Clique em "Carregar sem compactação" e selecione a pasta da extensão.',
  "Faça login no GMN Profile neste mesmo navegador.",
];

export default function ExtensaoPage() {
  const extUrl = extensionUrl;
  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="page-enter mx-auto max-w-2xl px-4 py-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold tracking-tight">Extensão de Pré-análise</h1>
          <p className="mt-1 text-sm text-muted">
            Analise qualquer perfil do Google com o máximo de dados — posts, perguntas e respostas e
            atributos — <strong>sem custo</strong>. A leitura acontece no seu navegador.
          </p>
        </div>

        {extUrl && (
          <a href={extUrl} target="_blank" rel="noopener noreferrer"
            className="mb-6 inline-block rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90">
            Instalar pela Chrome Web Store
          </a>
        )}

        <div className="rounded-3xl border border-border bg-white card-soft p-6">
          <h2 className="mb-3 font-semibold">Como instalar (modo desenvolvedor)</h2>
          <ol className="space-y-3">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <div className="mt-5 rounded-xl border border-brand/30 bg-brand/5 p-4 text-sm">
            <p className="font-medium">Como usar</p>
            <p className="mt-1 text-muted">Pesquise a empresa no Google (ou abra a ficha no Google Maps) → clique no botão verde <strong>Pré-análise GMN</strong>. A extensão faz uma <strong>análise profunda</strong>: lê o painel da Busca, abre a mesma empresa no Maps, entra em cada aba (avaliações, atualizações, sobre, fotos), rola até o fim e só então envia. Leva de 1 a 3 minutos — acompanhe o progresso no canto da tela e não feche a aba.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
