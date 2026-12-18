import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type PadrinhoRow = {
  nome: string;
  whatsapp: string | null;
  email: string | null;
  nascimento: string | null;
  padrinho_desde: string | null;
  apadrinhamentos: { criancas: { nome: string } | null }[] | null;
};

function formataData(iso: string | null): string {
  if (!iso) return "";
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

export async function GET() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  }

  const { data } = await supabase
    .from("padrinhos")
    .select(
      "nome, whatsapp, email, nascimento, padrinho_desde, apadrinhamentos(criancas(nome))",
    )
    .eq("status", "ativo")
    .order("nome");

  const workbook = new ExcelJS.Workbook();
  const aba = workbook.addWorksheet("Padrinhos e madrinhas ativos");
  aba.columns = [
    { header: "Nome", key: "nome", width: 38 },
    { header: "Whatsapp", key: "whatsapp", width: 18 },
    { header: "E-mail", key: "email", width: 30 },
    { header: "Nascimento", key: "nascimento", width: 14 },
    { header: "Padrinho desde", key: "padrinho_desde", width: 16 },
    { header: "Qtd. afilhados", key: "quantidade", width: 14 },
    { header: "Afilhados", key: "afilhados", width: 60 },
  ];
  aba.getRow(1).font = { bold: true };

  for (const p of (data ?? []) as unknown as PadrinhoRow[]) {
    const afilhados = (p.apadrinhamentos ?? [])
      .map((a) => a.criancas?.nome)
      .filter((n): n is string => Boolean(n));
    aba.addRow({
      nome: p.nome,
      whatsapp: p.whatsapp ?? "",
      email: p.email ?? "",
      nascimento: formataData(p.nascimento),
      padrinho_desde: formataData(p.padrinho_desde),
      quantidade: afilhados.length,
      afilhados: afilhados.join(", "),
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const dataHoje = new Date().toISOString().slice(0, 10);

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="padrinhos-ativos-${dataHoje}.xlsx"`,
    },
  });
}
