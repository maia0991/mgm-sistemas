import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Receipt, MessageCircle } from "lucide-react";

// Mesmo número de contato usado no aviso financeiro.
const WHATSAPP_NUMBER = "5599984132226";

export default function NotasFiscaisPage() {
  const linkInteresse = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    "Olá! Tenho interesse na emissão de notas fiscais pelo MGM Sistemas. Me avise quando estiver disponível."
  )}`;

  return (
    <Layout>
      <div className="animate-fade-in space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Notas Fiscais</h1>
          <p className="text-muted-foreground">
            Emissão de notas fiscais direto do sistema
          </p>
        </div>

        <div className="rounded-[30px] border border-border bg-card p-12 text-center space-y-4">
          <div className="flex justify-center">
            <div className="rounded-2xl bg-primary/10 p-4">
              <Receipt className="h-10 w-10 text-primary" />
            </div>
          </div>

          <h2 className="text-xl font-semibold text-foreground">Em Breve</h2>
          <p className="text-muted-foreground max-w-md mx-auto">
            A emissão de notas fiscais está em desenvolvimento. Em breve você
            poderá emitir a nota dos seus aluguéis e serviços (como montagem e
            frete) com poucos cliques, já com os dados do cliente preenchidos,
            e enviar para ele pelo WhatsApp ou e-mail.
          </p>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Para emitir, será necessário o certificado digital da sua empresa
            (e-CNPJ A1).
          </p>

          <div className="pt-2">
            <Button asChild className="rounded-[30px]">
              <a href={linkInteresse} target="_blank" rel="noreferrer">
                <MessageCircle className="mr-2 h-4 w-4" />
                Quero ser avisado
              </a>
            </Button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
