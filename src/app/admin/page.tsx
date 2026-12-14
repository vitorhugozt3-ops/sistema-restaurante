"use client";
import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import ProtegerRota from "@/components/ProtegerRota";
import { QRCodeSVG } from "qrcode.react";
import GerenciarEquipe from "@/components/GerenciarEquipe";
import {

  ShoppingBag, DollarSign, TrendingUp, Package, ChefHat,
  UtensilsCrossed, Palette, QrCode, ArrowLeft, Plus, Sparkles,
Star, Printer, CheckCircle2, PauseCircle, Trash2, Users
} from "lucide-react";

export default function PainelAdmin() {
  const [aba, setAba] = useState<"dashboard" | "cardapio" | "identidade" | "mesas" | "equipe">("dashboard");
  const [categorias, setCategorias] = useState<any[]>([]);
  const [itens, setItens] = useState<any[]>([]);
  const [adicionais, setAdicionais] = useState<any[]>([]);
  const [mesas, setMesas] = useState<any[]>([]);
  const [pedidosTodos, setPedidosTodos] = useState<any[]>([]);
  const [itensVendidosLista, setItensVendidosLista] = useState<any[]>([]);
  const [origemUrl, setOrigemUrl] = useState("");

  // Novo item
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");
  const [imagemUrl, setImagemUrl] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [tempoPreparo, setTempoPreparo] = useState("20");
  const [destaque, setDestaque] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  // Adicionais
  const [itemAdicionalAtivo, setItemAdicionalAtivo] = useState<string | null>(null);
  const [nomeAdicional, setNomeAdicional] = useState("");
  const [precoAdicional, setPrecoAdicional] = useState("");

  // Identidade & Contato
  const [configId, setConfigId] = useState("");
  const [nomeRestaurante, setNomeRestaurante] = useState("");
  const [slogan, setSlogan] = useState("");
  const [corPrimaria, setCorPrimaria] = useState("#f97316");
  const [capaUrl, setCapaUrl] = useState("");
  const [instagram, setInstagram] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [telefone, setTelefone] = useState("");
  const [endereco, setEndereco] = useState("");
  const [wifiNome, setWifiNome] = useState("");
  const [wifiSenha, setWifiSenha] = useState("");
  const [linkAvaliacao, setLinkAvaliacao] = useState("");
  const [salvandoConfig, setSalvandoConfig] = useState(false);

  const carregarTudo = async () => {
    const [
      { data: catData },
      { data: itensData },
      { data: adicsData },
      { data: mesasData },
      { data: pedsData },
      { data: ipData },
      { data: cfg },
    ] = await Promise.all([
      supabase.from("categorias").select("*").order("ordem"),
      supabase.from("itens_cardapio").select("*, categorias(nome)").order("nome"),
      supabase.from("adicionais").select("*").order("nome"),
      supabase.from("mesas").select("*").order("numero"),
      supabase.from("pedidos").select("*, mesas(numero)").order("criado_em", { ascending: false }).limit(50),
      supabase.from("itens_pedido").select("quantidade, preco_unitario, itens_cardapio(nome)"),
      supabase.from("configuracoes").select("*").limit(1).single(),
    ]);

    if (catData) {
      setCategorias(catData);
      if (catData.length > 0 && !categoriaId) setCategoriaId(catData[0].id);
    }
    if (itensData) setItens(itensData);
    if (adicsData) setAdicionais(adicsData);
    if (mesasData) setMesas(mesasData);
    if (pedsData) setPedidosTodos(pedsData);
    if (ipData) setItensVendidosLista(ipData);

    if (cfg) {
      setConfigId(cfg.id);
      setNomeRestaurante(cfg.nome_restaurante || "");
      setSlogan(cfg.slogan || "Sabor artesanal preparado na hora para você");
      setCorPrimaria(cfg.cor_primaria || "#f97316");
      setCapaUrl(cfg.capa_url || cfg.banner_url || "");
      setInstagram(cfg.instagram || "");
      setWhatsapp(cfg.whatsapp || "");
      setTelefone(cfg.telefone || "");
      setEndereco(cfg.endereco || "");
      setWifiNome(cfg.wifi_nome || "");
      setWifiSenha(cfg.wifi_senha || "");
      setLinkAvaliacao(cfg.link_avaliacao || "");
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") setOrigemUrl(window.location.origin);
    carregarTudo();
  }, []);

  const metricas = useMemo(() => {
    const validos = pedidosTodos.filter((p) => p.status !== "cancelado");
    const pagos = pedidosTodos.filter((p) => p.status === "pago");
    const faturamentoTotal = pagos.reduce((acc, p) => acc + Number(p.total || 0), 0);
    const emAberto = validos.filter((p) => p.status !== "pago").reduce((acc, p) => acc + Number(p.total || 0), 0);
    const ticketMedio = validos.length > 0 ? (faturamentoTotal + emAberto) / validos.length : 0;
    const qtdProdutos = itensVendidosLista.reduce((acc, i) => acc + Number(i.quantidade || 0), 0);

    const mapaTop: Record<string, { nome: string; qtd: number; valor: number }> = {};
    itensVendidosLista.forEach((ip) => {
      const n = ip.itens_cardapio?.nome || "Item";
      if (!mapaTop[n]) mapaTop[n] = { nome: n, qtd: 0, valor: 0 };
      mapaTop[n].qtd += Number(ip.quantidade || 0);
      mapaTop[n].valor += Number(ip.quantidade || 0) * Number(ip.preco_unitario || 0);
    });
    const topProdutos = Object.values(mapaTop).sort((a, b) => b.valor - a.valor).slice(0, 5);

    return {
      totalPedidos: validos.length,
      faturamentoTotal,
      emAberto,
      ticketMedio,
      qtdProdutos,
      topProdutos,
    };
  }, [pedidosTodos, itensVendidosLista]);

  const uploadImagem = async (arquivo: File, destino: "prato" | "capa") => {
    setEnviandoFoto(true);
    const extensao = arquivo.name.split(".").pop();
    const nomeArquivo = `${destino}-${Date.now()}.${extensao}`;
    const { error } = await supabase.storage.from("cardapio").upload(nomeArquivo, arquivo);
    if (error) {
      alert("Erro ao enviar imagem.");
      setEnviandoFoto(false);
      return;
    }
    const { data } = supabase.storage.from("cardapio").getPublicUrl(nomeArquivo);
    if (destino === "prato") setImagemUrl(data.publicUrl);
    else setCapaUrl(data.publicUrl);
    setEnviandoFoto(false);
  };

  const gerarDescricaoProfissional = () => {
    if (!nome.trim()) return alert("Digite primeiro o nome do prato!");
    const n = nome.toLowerCase();
    if (n.includes("picanha") || n.includes("carne") || n.includes("filé")) {
      setDescricao(`Corte nobre de ${nome} grelhado no ponto perfeito, suculento por dentro e selado por fora, acompanhado de guarnições frescas.`);
    } else if (n.includes("burger") || n.includes("hamburguer") || n.includes("x-")) {
      setDescricao(`${nome} artesanal preparado com blend especial de carnes selecionadas, queijo derretido e molho exclusivo no pão brioche.`);
    } else if (n.includes("pizza")) {
      setDescricao(`${nome} com massa de fermentação natural assada em alta temperatura, borda crocante e cobertura generosa.`);
    } else {
      setDescricao(`${nome} preparado na hora com ingredientes frescos e tempero exclusivo da casa.`);
    }
  };

  const cadastrarProduto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome || !preco || !categoriaId) return;
    await supabase.from("itens_cardapio").insert({
      nome,
      descricao,
      preco: parseFloat(preco.replace(",", ".")),
      imagem_url: imagemUrl || null,
      categoria_id: categoriaId,
      tempo_preparo_minutos: parseInt(tempoPreparo) || 15,
      destaque,
      disponivel: true,
    });
    setNome("");
    setDescricao("");
    setPreco("");
    setImagemUrl("");
    setDestaque(false);
    carregarTudo();
    alert("Prato cadastrado com sucesso!");
  };

  const alternarDisponibilidade = async (id: string, atual: boolean) => {
    await supabase.from("itens_cardapio").update({ disponivel: !atual }).eq("id", id);
    carregarTudo();
  };

  const alternarDestaque = async (id: string, atual: boolean) => {
    await supabase.from("itens_cardapio").update({ destaque: !atual }).eq("id", id);
    carregarTudo();
  };

  const adicionarExtraPrato = async (itemId: string) => {
    if (!nomeAdicional.trim() || !precoAdicional) return;
    await supabase.from("adicionais").insert({
      item_id: itemId,
      nome: nomeAdicional.trim(),
      preco: parseFloat(precoAdicional.replace(",", ".")),
    });
    setNomeAdicional("");
    setPrecoAdicional("");
    carregarTudo();
  };

  const removerExtraPrato = async (adicId: string) => {
    await supabase.from("adicionais").delete().eq("id", adicId);
    carregarTudo();
  };

  const salvarIdentidade = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoConfig(true);
    await supabase
      .from("configuracoes")
      .update({
        nome_restaurante: nomeRestaurante,
        slogan,
        cor_primaria: corPrimaria,
        capa_url: capaUrl || null,
        banner_url: capaUrl || null,
        instagram: instagram.trim() || null,
        whatsapp: whatsapp.trim() || null,
        telefone: telefone.trim() || null,
        endereco: endereco.trim() || null,
        wifi_nome: wifiNome.trim() || null,
        wifi_senha: wifiSenha.trim() || null,
        link_avaliacao: linkAvaliacao.trim() || null,
      })
      .eq("id", configId);
    setSalvandoConfig(false);
    alert("Configurações visuais atualizadas!");
  };
  return (
    <ProtegerRota rolesPermitidas={["admin"]}>
      <div className="min-h-screen bg-[#09090b] text-zinc-100 p-4 sm:p-6">
        {/* Cabeçalho */}
        <header className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-4 pb-5 mb-6 border-b border-zinc-800/90 print:hidden">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg bg-orange-500/15 text-orange-400 border border-orange-500/30">
                Admin
              </span>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                {nomeRestaurante || "Painel Gerencial"}
              </h1>
            </div>
            <p className="text-zinc-400 text-xs mt-1">Central de inteligência, cardápio, Wi-Fi e QR Codes</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/cozinha" className="bg-orange-600 hover:bg-orange-500 text-white px-3.5 py-2.5 rounded-xl text-xs font-extrabold shadow-lg transition">
              👨‍🍳 Cozinha
            </Link>
            <Link href="/garcom" className="bg-sky-600 hover:bg-sky-500 text-white px-3.5 py-2.5 rounded-xl text-xs font-extrabold shadow-lg transition">
              🤵 Garçom
            </Link>
            <Link href="/caixa" className="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2.5 rounded-xl text-xs font-extrabold shadow-lg transition">
              💰 Caixa
            </Link>
            <Link href="/" className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" /> Início
            </Link>
          </div>
        </header>

        {/* Navegação de Abas */}
        <nav className="max-w-7xl mx-auto flex flex-wrap gap-2.5 mb-6 print:hidden">
        {[
          { id: "dashboard", label: "Visão Geral & Métricas", icon: TrendingUp },
          { id: "cardapio", label: `Cardápio & Adicionais (${itens.length})`, icon: UtensilsCrossed },
          { id: "identidade", label: "Marca, Wi-Fi & Contato", icon: Palette },
          { id: "mesas", label: `QR Codes (${mesas.length})`, icon: QrCode },
          { id: "equipe", label: "Equipe & Acessos", icon: Users },
        ].map((tab) => {
            const Icon = tab.icon;
            const ativa = aba === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setAba(tab.id as any)}
                className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition ${
                  ativa
                    ? "bg-white text-zinc-950 shadow-lg"
                    : "bg-[#141417] text-zinc-400 border border-zinc-800 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* ABA 0: DASHBOARD ANALÍTICO DARK (Igual Referência 3) */}
        {aba === "dashboard" && (
          <div className="max-w-7xl mx-auto space-y-6">
            {/* 4 Cards KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#141417] border border-zinc-800/90 rounded-2xl p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-400">Pedidos Totais</p>
                  <p className="text-2xl font-black text-white mt-0.5">{metricas.totalPedidos}</p>
                </div>
              </div>

              <div className="bg-[#141417] border border-zinc-800/90 rounded-2xl p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <DollarSign className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-400">Receita Recebida</p>
                  <p className="text-2xl font-black text-emerald-400 mt-0.5">
                    R$ {metricas.faturamentoTotal.toFixed(2).replace(".", ",")}
                  </p>
                </div>
              </div>

              <div className="bg-[#141417] border border-zinc-800/90 rounded-2xl p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-400">Ticket Médio</p>
                  <p className="text-2xl font-black text-white mt-0.5">
                    R$ {metricas.ticketMedio.toFixed(2).replace(".", ",")}
                  </p>
                </div>
              </div>

              <div className="bg-[#141417] border border-zinc-800/90 rounded-2xl p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/15 text-purple-400 flex items-center justify-center shrink-0">
                  <Package className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-400">Itens Vendidos</p>
                  <p className="text-2xl font-black text-white mt-0.5">{metricas.qtdProdutos}</p>
                </div>
              </div>
            </div>

            {/* Gráfico de Fluxo + Top Produtos */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-[#141417] border border-zinc-800/90 rounded-3xl p-6 flex flex-col justify-between">
                <div className="flex flex-wrap justify-between items-start gap-4 mb-6">
                  <div>
                    <h2 className="text-base font-black text-white">Desempenho Financeiro</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">Consolidado de vendas pagas e mesas em consumo</p>
                  </div>
                  <div className="flex gap-6">
                    <div>
                      <span className="text-[11px] text-emerald-400 font-bold block">● Caixa Fechado</span>
                      <span className="text-lg font-black text-white">R$ {metricas.faturamentoTotal.toFixed(2).replace(".", ",")}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-amber-400 font-bold block">● Em Consumo (Mesas)</span>
                      <span className="text-lg font-black text-white">R$ {metricas.emAberto.toFixed(2).replace(".", ",")}</span>
                    </div>
                  </div>
                </div>

                {/* Curva Visual SVG Estilo Analytics */}
                <div className="relative h-44 w-full pt-4">
                  <svg viewBox="0 0 600 160" className="w-full h-full overflow-visible">
                    <defs>
                      <linearGradient id="gradArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0,130 C80,120 120,30 200,55 C280,80 330,135 410,95 C490,55 540,20 600,35 L600,155 L0,155 Z"
                      fill="url(#gradArea)"
                    />
                    <path
                      d="M0,130 C80,120 120,30 200,55 C280,80 330,135 410,95 C490,55 540,20 600,35"
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="flex justify-between text-[11px] text-zinc-500 font-mono mt-2 border-t border-zinc-800/80 pt-2">
                    <span>12:00</span>
                    <span>14:00</span>
                    <span>18:00</span>
                    <span>20:00</span>
                    <span>22:00</span>
                  </div>
                </div>
              </div>

              {/* Produtos Mais Vendidos */}
              {/* Produtos Mais Vendidos */}
              <div className="bg-[#141417] border border-zinc-800/90 rounded-3xl p-6 space-y-4">
                <h2 className="text-base font-black text-white">Mais Vendidos</h2>
                {metricas.topProdutos.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-8 text-center">Aguardando primeiras vendas...</p>
                ) : (
                  <div className="space-y-3">
                    {metricas.topProdutos.map((prod, i) => {
                      const cores = ["bg-sky-500", "bg-emerald-500", "bg-amber-500", "bg-purple-500", "bg-rose-500"];
                      return (
                        <div key={prod.nome} className="flex items-center justify-between text-xs bg-zinc-900/70 p-3 rounded-xl border border-zinc-800/70">
                          <div className="flex items-center gap-2.5">
                            <span className={`w-2.5 h-2.5 rounded-full ${cores[i % cores.length]}`} />
                            <div>
                              <p className="font-bold text-zinc-100">{prod.nome}</p>
                              <p className="text-[11px] text-zinc-500">{prod.qtd} unidades</p>
                            </div>
                          </div>
                          <span className="font-extrabold text-zinc-200">
                            R$ {prod.valor.toFixed(2).replace(".", ",")}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Últimos Pedidos */}
            <div className="bg-[#141417] border border-zinc-800/90 rounded-3xl p-6">
              <h2 className="text-base font-black text-white mb-4">Ordens Recentes</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-500 uppercase">
                      <th className="pb-3">Mesa</th>
                      <th className="pb-3">Total</th>
                      <th className="pb-3">Horário</th>
                      <th className="pb-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {pedidosTodos.slice(0, 8).map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 font-bold text-white">Mesa {String(p.mesas?.numero || "?").padStart(2, "0")}</td>
                        <td className="py-3 font-extrabold text-emerald-400">R$ {Number(p.total).toFixed(2).replace(".", ",")}</td>
                        <td className="py-3 text-zinc-400">{new Date(p.criado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</td>
                        <td className="py-3">
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-zinc-800 text-zinc-200">
                            {p.status.replace("_", " ")}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        {/* ABA 1: CARDÁPIO & ADICIONAIS */}
        {aba === "cardapio" && (
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={cadastrarProduto} className="bg-[#141417] p-6 rounded-3xl border border-zinc-800 space-y-4 h-fit">
              <h2 className="text-lg font-black border-b border-zinc-800 pb-3 text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-orange-400" /> Novo Produto
              </h2>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase">Categoria</label>
                <select
                  value={categoriaId}
                  onChange={(e) => setCategoriaId(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 mt-1 text-sm text-white"
                >
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>{c.nome}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase">Nome do Prato / Bebida</label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Picanha na Chapa"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 mt-1 text-sm text-white"
                />
              </div>

              <div>
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-zinc-400 uppercase">Descrição</label>
                  <button
                    type="button"
                    onClick={gerarDescricaoProfissional}
                    className="text-[11px] bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2.5 py-1 rounded-lg font-bold flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" /> Gerar Texto
                  </button>
                </div>
                <textarea
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  rows={3}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 mt-1.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase block mb-1">Foto do Prato</label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-700 rounded-xl p-4 cursor-pointer hover:bg-zinc-900/50 transition">
                  {imagemUrl ? (
                    <img src={imagemUrl} alt="Preview" className="w-full h-32 object-cover rounded-lg" />
                  ) : (
                    <span className="text-xs font-bold text-zinc-400">
                      {enviandoFoto ? "⏳ Enviando..." : "📸 Escolher foto do dispositivo"}
                    </span>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadImagem(f, "prato");
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-zinc-400 uppercase">Preço (R$)</label>
                  <input
                    type="text"
                    required
                    value={preco}
                    onChange={(e) => setPreco(e.target.value)}
                    placeholder="59,90"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 mt-1 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-zinc-400 uppercase">Preparo (min)</label>
                  <input
                    type="number"
                    value={tempoPreparo}
                    onChange={(e) => setTempoPreparo(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 mt-1 text-sm text-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-zinc-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={destaque}
                  onChange={(e) => setDestaque(e.target.checked)}
                  className="rounded w-4 h-4 accent-orange-500"
                />
                ⭐ Marcar como Popular / Destaque da Casa
              </label>

              <button
                type="submit"
                disabled={enviandoFoto}
                className="w-full bg-orange-600 hover:bg-orange-500 text-white py-3.5 rounded-xl font-extrabold shadow-lg transition"
              >
                Salvar no Cardápio
              </button>
            </form>

            <div className="lg:col-span-2 bg-[#141417] p-6 rounded-3xl border border-zinc-800 space-y-4">
              <h2 className="text-lg font-black border-b border-zinc-800 pb-3 text-white">Itens Cadastrados</h2>
              {itens.map((item) => {
                const extrasItem = adicionais.filter((a) => a.item_id === item.id);
                const abertoExtra = itemAdicionalAtivo === item.id;

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border space-y-3 ${
                      item.disponivel ? "bg-zinc-900/60 border-zinc-800" : "bg-zinc-950 border-zinc-900 opacity-50"
                    }`}
                  >
                    <div className="flex flex-wrap justify-between items-center gap-4">
                      <div className="flex items-center gap-4">
                        {item.imagem_url ? (
                          <img src={item.imagem_url} alt={item.nome} className="w-16 h-16 rounded-xl object-cover border border-zinc-800 shrink-0" />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-zinc-900 flex items-center justify-center text-zinc-600 shrink-0">
                            <UtensilsCrossed className="w-6 h-6" />
                          </div>
                        )}
                        <div>
                          <span className="text-[11px] font-bold uppercase text-orange-400">{item.categorias?.nome}</span>
                          <h3 className="font-bold text-white text-base">{item.nome}</h3>
                          <p className="text-sm font-extrabold text-emerald-400">R$ {Number(item.preco).toFixed(2).replace(".", ",")}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => alternarDestaque(item.id, item.destaque)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 ${
                            item.destaque
                              ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                              : "bg-zinc-900 border-zinc-800 text-zinc-400"
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" /> {item.destaque ? "Popular" : "Destacar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setItemAdicionalAtivo(abertoExtra ? null : item.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30"
                        >
                          + Adicionais ({extrasItem.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => alternarDisponibilidade(item.id, item.disponivel)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${
                            item.disponivel
                              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                              : "bg-red-500/15 text-red-300 border border-red-500/30"
                          }`}
                        >
                          {item.disponivel ? <CheckCircle2 className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />}
                          {item.disponivel ? "Ativo" : "Pausado"}
                        </button>
                      </div>
                    </div>
{abertoExtra && (
                      <div className="bg-zinc-950 p-3.5 rounded-xl border border-zinc-800 space-y-2.5">
                        <p className="text-xs font-extrabold uppercase text-zinc-400">Adicionais deste prato</p>
                        <div className="flex flex-wrap gap-2">
                          {extrasItem.map((ex) => (
                            <span key={ex.id} className="inline-flex items-center gap-2 bg-zinc-900 border border-zinc-700 px-2.5 py-1 rounded-lg text-xs font-semibold text-zinc-200">
                              {ex.nome} (+R$ {Number(ex.preco).toFixed(2)})
                              <button type="button" onClick={() => removerExtraPrato(ex.id)} className="text-red-400 hover:text-red-300 font-bold">
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={nomeAdicional}
                            onChange={(e) => setNomeAdicional(e.target.value)}
                            placeholder="Ex: Borda Recheada"
                            className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={precoAdicional}
                            onChange={(e) => setPrecoAdicional(e.target.value)}
                            placeholder="Preço (10,00)"
                            className="w-28 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => adicionarExtraPrato(item.id)}
                            className="bg-orange-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                          >
                            Adicionar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ABA 2: MARCA, WI-FI & CONTATO */}
        {aba === "identidade" && (
          <form onSubmit={salvarIdentidade} className="max-w-3xl mx-auto bg-[#141417] p-8 rounded-3xl border border-zinc-800 space-y-5">
            <h2 className="text-xl font-black border-b border-zinc-800 pb-3 text-white">🎨 Marca, Wi-Fi e Links Sociais</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase">Nome do Restaurante</label>
                <input
                  type="text"
                  required
                  value={nomeRestaurante}
                  onChange={(e) => setNomeRestaurante(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 mt-1 text-sm text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase">Slogan de Boas-Vindas</label>
                <input
                  type="text"
                  value={slogan}
                  onChange={(e) => setSlogan(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 mt-1 text-sm text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase">Rede Wi-Fi (Clientes)</label>
                <input
                  type="text"
                  value={wifiNome}
                  onChange={(e) => setWifiNome(e.target.value)}
                  placeholder="Ex: Restaurante-WiFi"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 mt-1 text-sm text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase">Senha do Wi-Fi</label>
                <input
                  type="text"
                  value={wifiSenha}
                  onChange={(e) => setWifiSenha(e.target.value)}
                  placeholder="Ex: sabor2026"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 mt-1 text-sm text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase">Instagram (@usuario)</label>
                <input
                  type="text"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="@seurestaurante"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 mt-1 text-sm text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase">WhatsApp (com DDD)</label>
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="5565999999999"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 mt-1 text-sm text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase">Endereço Completo</label>
                <input
                  type="text"
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  placeholder="Av. Principal, 123 - Centro"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 mt-1 text-sm text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase">Link Avaliação Google</label>
                <input
                  type="text"
                  value={linkAvaliacao}
                  onChange={(e) => setLinkAvaliacao(e.target.value)}
                  placeholder="https://g.page..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 mt-1 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-400 uppercase block mb-1">Cor de Destaque do App</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={corPrimaria}
                  onChange={(e) => setCorPrimaria(e.target.value)}
                  className="w-16 h-12 rounded-xl cursor-pointer border border-zinc-700 bg-zinc-900"
                />
                <span className="text-sm font-mono font-bold text-zinc-300">{corPrimaria}</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-400 uppercase block mb-1">Banner / Foto de Capa do Hero</label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-700 rounded-2xl p-5 cursor-pointer hover:bg-zinc-900/50 transition">
                {capaUrl ? (
                  <img src={capaUrl} alt="Capa" className="w-full h-36 object-cover rounded-xl" />
                ) : (
                  <span className="text-xs font-bold text-zinc-400">
                    {enviandoFoto ? "⏳ Enviando banner..." : "🖼️ Clique para subir uma imagem de capa"}
                  </span>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadImagem(file, "capa");
                  }}
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={salvandoConfig || enviandoFoto}
              className="w-full bg-orange-600 hover:bg-orange-500 text-white py-3.5 rounded-xl font-extrabold shadow-lg transition"
            >
              {salvandoConfig ? "Salvando..." : "Salvar Todas as Configurações"}
            </button>
          </form>
        )}
        {/* ABA 3: QR CODES DAS MESAS */}
        {aba === "mesas" && (
          <div className="max-w-7xl mx-auto bg-[#141417] p-6 rounded-3xl border border-zinc-800 print:bg-white print:border-none">
            <div className="flex flex-wrap justify-between items-center gap-4 mb-6 print:hidden">
              <div>
                <h2 className="text-lg font-black text-white">Placas de QR Code das Mesas</h2>
                <p className="text-xs text-zinc-400">Clique no QR Code para abrir o cardápio ou imprima para as mesas</p>
              </div>
              <button
                onClick={() => window.print()}
                className="bg-white text-zinc-950 hover:bg-zinc-200 px-5 py-2.5 rounded-xl font-extrabold text-xs shadow flex items-center gap-2"
              >
                <Printer className="w-4 h-4" /> Imprimir / Salvar PDF
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
              {mesas.map((mesa) => {
                const linkMesa = `${origemUrl}/m/${mesa.codigo_unico}`;
                return (
                  <div
                    key={mesa.id}
                    className="p-4 border-2 border-dashed border-zinc-300 rounded-2xl bg-white flex flex-col items-center text-center gap-2 break-inside-avoid"
                  >
                    <span className="text-xs font-bold uppercase tracking-wider text-orange-600">Cardápio Digital</span>
                    <span className="font-extrabold text-2xl text-slate-900">MESA {mesa.numero}</span>
                    {origemUrl && (
                      <a
                        href={linkMesa}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 bg-white rounded-lg hover:scale-105 transition cursor-pointer"
                      >
                        <QRCodeSVG value={linkMesa} size={150} />
                      </a>
                    )}
                    <p className="text-[11px] text-slate-500 font-medium">Aponte a câmera ou encoste o celular</p>
                  </div>
                );
              })}
   </div>
          </div>
        )}

        {/* ABA 4: GERENCIAMENTO DE EQUIPE */}
        {aba === "equipe" && (
          <div className="max-w-7xl mx-auto">
            <GerenciarEquipe />
          </div>
        )}
      </div>
    </ProtegerRota>
  );
}