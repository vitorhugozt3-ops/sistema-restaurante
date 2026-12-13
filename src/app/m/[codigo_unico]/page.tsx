"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  Search, Plus, Minus, ShoppingBag, Receipt, BellRing,
  Clock, X, Sparkles, UtensilsCrossed, Wifi, Globe,
  Phone, MapPin, Star, Copy, Check, ChevronRight, ChevronLeft,
  Home, LayoutGrid, Flame, Award
} from "lucide-react";

export default function CardapioDigitalMesa() {
  const params = useParams();
  const codigoUnico = params?.codigo_unico as string;

  const [config, setConfig] = useState<any>(null);
  const [mesa, setMesa] = useState<any>(null);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [itens, setItens] = useState<any[]>([]);
  const [adicionaisLista, setAdicionaisLista] = useState<any[]>([]);
  const [pedidosMesa, setPedidosMesa] = useState<any[]>([]);
  const [maisVendidosIds, setMaisVendidosIds] = useState<string[]>([]);
  const [carregando, setCarregando] = useState(true);

  const [busca, setBusca] = useState("");
  const [mostrarBusca, setMostrarBusca] = useState(false);
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>("todas");
  const [sacola, setSacola] = useState<any[]>([]);
  const [obsGeral, setObsGeral] = useState("");

  const [itemModal, setItemModal] = useState<any>(null);
  const [qtdModal, setQtdModal] = useState(1);
  const [obsModal, setObsModal] = useState("");
  const [adicionaisSelecionados, setAdicionaisSelecionados] = useState<any[]>([]);

  const [abaAberta, setAbaAberta] = useState<"nenhuma" | "sacola" | "comanda" | "wifi" | "info">("nenhuma");
  const [wifiCopiado, setWifiCopiado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [avisoToast, setAvisoToast] = useState("");
  const [slideAtual, setSlideAtual] = useState(0);

  const mostrarToast = (msg: string) => {
    setAvisoToast(msg);
    setTimeout(() => setAvisoToast(""), 3200);
  };

  const carregarDados = async () => {
    if (!codigoUnico) return;
    const [{ data: cfg }, { data: mesaData }, { data: cats }, { data: pratos }, { data: adics }, { data: vendidos }] = await Promise.all([
      supabase.from("configuracoes").select("*").limit(1).single(),
      supabase.from("mesas").select("*").eq("codigo_unico", codigoUnico).single(),
      supabase.from("categorias").select("*").order("ordem", { ascending: true }),
      supabase.from("itens_cardapio").select("*").eq("disponivel", true).order("nome"),
      supabase.from("adicionais").select("*").order("nome"),
      supabase.from("itens_pedido").select("item_id, quantidade"),
    ]);

    if (cfg) setConfig(cfg);
    if (mesaData) {
      setMesa(mesaData);
      carregarComanda(mesaData.id);
    }
    if (cats) setCategorias(cats);
    if (pratos) setItens(pratos);
    if (adics) setAdicionaisLista(adics);

    if (vendidos && vendidos.length > 0) {
      const contagem: Record<string, number> = {};
      vendidos.forEach((v: any) => {
        contagem[v.item_id] = (contagem[v.item_id] || 0) + Number(v.quantidade || 1);
      });
      const ordenados = Object.entries(contagem)
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => id);
      setMaisVendidosIds(ordenados);
    }
    setCarregando(false);
  };

  const carregarComanda = async (mesaId: string) => {
    const { data } = await supabase
      .from("pedidos")
      .select("*, itens_pedido(id, quantidade, preco_unitario, observacoes, adicionais_json, itens_cardapio(nome))")
      .eq("mesa_id", mesaId)
      .not("status", "in", '("pago","cancelado")')
      .order("criado_em", { ascending: false });

    if (data) setPedidosMesa(data);
  };

  useEffect(() => {
    carregarDados();
  }, [codigoUnico]);

  useEffect(() => {
    if (!mesa?.id) return;
    const channel = supabase
      .channel(`mesa-luxury-${mesa.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "pedidos", filter: `mesa_id=eq.${mesa.id}` }, () =>
        carregarComanda(mesa.id)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [mesa?.id]);

  const itensMaisPedidos = useMemo(() => {
    const porVenda = maisVendidosIds
      .map((id) => itens.find((i) => i.id === id))
      .filter(Boolean);
    const destaques = itens.filter((i) => i.destaque && !porVenda.some((v) => v?.id === i.id));
    const combinado = [...porVenda, ...destaques];
    return combinado.length > 0 ? combinado.slice(0, 6) : itens.slice(0, 5);
  }, [itens, maisVendidosIds]);

  const slidesHero = useMemo(() => itensMaisPedidos.slice(0, 5), [itensMaisPedidos]);

  useEffect(() => {
    if (slidesHero.length <= 1) return;
    const timer = setInterval(() => {
      setSlideAtual((prev) => (prev + 1) % slidesHero.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [slidesHero.length]);

  const itensFiltrados = useMemo(() => {
    return itens.filter((item) => {
      const bateCategoria = categoriaAtiva === "todas" || item.categoria_id === categoriaAtiva;
      const bateBusca =
        item.nome.toLowerCase().includes(busca.toLowerCase()) ||
        (item.descricao && item.descricao.toLowerCase().includes(busca.toLowerCase()));
      return bateCategoria && bateBusca;
    });
  }, [itens, categoriaAtiva, busca]);

  const categoriaSelecionadaObj = categorias.find((c) => c.id === categoriaAtiva);

  const abrirModalPrato = (item: any) => {
    setItemModal(item);
    setQtdModal(1);
    setObsModal("");
    setAdicionaisSelecionados([]);
  };

  const alternarAdicional = (adic: any) => {
    setAdicionaisSelecionados((prev) =>
      prev.some((a) => a.id === adic.id) ? prev.filter((a) => a.id !== adic.id) : [...prev, adic]
    );
  };

  const adicionarRapido = (item: any) => {
    const temAdicionais = adicionaisLista.some((a) => a.item_id === item.id);
    if (temAdicionais) {
      abrirModalPrato(item);
      return;
    }
    setSacola((prev) => {
      const idx = prev.findIndex((i) => i.item.id === item.id && !i.observacoes && i.adicionais.length === 0);
      if (idx > -1) {
        const copia = [...prev];
        copia[idx].quantidade += 1;
        return copia;
      }
      return [...prev, { uid: crypto.randomUUID(), item, quantidade: 1, observacoes: "", adicionais: [], precoUnitarioFinal: Number(item.preco) }];
    });
    mostrarToast(`${item.nome} adicionado ao pedido`);
  };

  const confirmarModal = () => {
    if (!itemModal) return;
    const somaAdicionais = adicionaisSelecionados.reduce((acc, a) => acc + Number(a.preco), 0);
    const precoUnitarioFinal = Number(itemModal.preco) + somaAdicionais;

    setSacola((prev) => [
      ...prev,
      {
        uid: crypto.randomUUID(),
        item: itemModal,
        quantidade: qtdModal,
        observacoes: obsModal.trim(),
        adicionais: adicionaisSelecionados,
        precoUnitarioFinal,
      },
    ]);
    mostrarToast(`${qtdModal}x ${itemModal.nome} adicionado`);
    setItemModal(null);
  };

  const alterarQtdSacola = (uid: string, delta: number) => {
    setSacola((prev) =>
      prev
        .map((entry) => (entry.uid === uid ? { ...entry, quantidade: entry.quantidade + delta } : entry))
        .filter((entry) => entry.quantidade > 0)
    );
  };

  const totalSacola = sacola.reduce((acc, el) => acc + el.precoUnitarioFinal * el.quantidade, 0);
  const qtdTotalSacola = sacola.reduce((acc, el) => acc + el.quantidade, 0);
  const totalComanda = pedidosMesa.reduce((acc, p) => acc + Number(p.total || 0), 0);

  const enviarPedido = async () => {
    if (!mesa || sacola.length === 0 || enviando) return;
    setEnviando(true);

    const { data: novoPedido, error } = await supabase
      .from("pedidos")
      .insert({
        mesa_id: mesa.id,
        status: "novo",
        total: totalSacola,
        observacoes_gerais: obsGeral.trim() || null,
      })
      .select()
      .single();

    if (!error && novoPedido) {
      const itensInsert = sacola.map((el) => ({
        pedido_id: novoPedido.id,
        item_id: el.item.id,
        quantidade: el.quantidade,
        preco_unitario: el.precoUnitarioFinal,
        observacoes: el.observacoes || null,
        adicionais_json: el.adicionais.length > 0 ? JSON.stringify(el.adicionais.map((a: any) => ({ nome: a.nome, preco: a.preco }))) : null,
      }));

      await supabase.from("itens_pedido").insert(itensInsert);
      await supabase.from("mesas").update({ status: "ocupada" }).eq("id", mesa.id);

      setSacola([]);
      setObsGeral("");
      setAbaAberta("comanda");
      carregarComanda(mesa.id);
      mostrarToast("Seu pedido foi enviado à cozinha");
    }
    setEnviando(false);
  };

  const pedirConta = async () => {
    if (!mesa) return;
    await supabase.from("mesas").update({ status: "aguardando_pagamento" }).eq("id", mesa.id);
    setMesa({ ...mesa, status: "aguardando_pagamento" });
    mostrarToast("Nossa equipe foi notificada para fechar sua conta");
  };

  const copiarWifi = () => {
    if (!config?.wifi_senha) return;
    navigator.clipboard.writeText(config.wifi_senha);
    setWifiCopiado(true);
    setTimeout(() => setWifiCopiado(false), 2500);
  };
  if (carregando) {
    return (
      <div className="min-h-screen bg-[#090807] flex flex-col items-center justify-center p-6 text-[#A89F91]">
        <UtensilsCrossed className="w-8 h-8 text-[#D4AF37] animate-pulse mb-3" />
        <p className="font-serif text-sm tracking-widest uppercase">Preparando o Menu...</p>
      </div>
    );
  }

  if (!mesa) {
    return (
      <div className="min-h-screen bg-[#090807] flex items-center justify-center p-6 text-center text-[#F5F0E6]">
        <div className="bg-[#12100E] p-8 rounded-2xl border border-[#C5A059]/30 max-w-sm">
          <h1 className="font-serif text-xl mb-2">Mesa não identificada</h1>
          <p className="text-xs text-[#A89F91]">Por favor, leia novamente o QR Code sobre a sua mesa.</p>
        </div>
      </div>
    );
  }

  const adicionaisDoPratoModal = itemModal ? adicionaisLista.filter((a) => a.item_id === itemModal.id) : [];
  const somaAdicsModal = adicionaisSelecionados.reduce((acc, a) => acc + Number(a.preco), 0);

  return (
    <div id="topo-menu" className="min-h-screen bg-[#090807] text-[#F5F0E6] pb-28 max-w-2xl mx-auto border-x border-[#C5A059]/15 relative">
      {avisoToast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-[#14120F]/95 backdrop-blur-md border border-[#D4AF37]/50 text-[#F5F0E6] text-xs font-medium px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
          {avisoToast}
        </div>
      )}

      {/* Barra Superior */}
      <header className="sticky top-0 z-30 bg-[#090807]/90 backdrop-blur-md border-b border-[#C5A059]/15 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="border border-[#C5A059]/45 bg-[#14120F] text-[#D4AF37] text-[10px] font-bold tracking-[0.2em] uppercase px-3 py-1 rounded-full">
            Mesa {String(mesa.numero).padStart(2, "0")}
          </span>
          {config?.wifi_nome && (
            <button
              onClick={() => setAbaAberta("wifi")}
              className="border border-zinc-800 bg-[#14120F] text-[#A89F91] hover:text-[#F5F0E6] text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full flex items-center gap-1 transition"
            >
              <Wifi className="w-3 h-3 text-[#D4AF37]" /> Wi-Fi
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setMostrarBusca(!mostrarBusca)}
            aria-label="Pesquisar"
            className="w-9 h-9 rounded-full border border-[#C5A059]/25 bg-[#14120F] flex items-center justify-center text-[#E5D3B3] hover:border-[#D4AF37] transition"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            onClick={() => setAbaAberta("info")}
            aria-label="Informações da Casa"
            className="w-9 h-9 rounded-full border border-[#C5A059]/25 bg-[#14120F] flex items-center justify-center text-[#E5D3B3] hover:border-[#D4AF37] transition"
          >
            <Award className="w-4 h-4 text-[#D4AF37]" />
          </button>
        </div>
      </header>

      {/* Pesquisa */}
      {mostrarBusca && (
        <div className="px-4 py-3 bg-[#100E0C] border-b border-[#C5A059]/15">
          <div className="relative">
            <Search className="w-4 h-4 text-[#C5A059] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar produto..."
              className="w-full bg-[#161411] border border-[#C5A059]/30 text-sm text-[#F5F0E6] placeholder-[#6E665C] rounded-xl pl-10 pr-8 py-2.5 outline-none focus:border-[#D4AF37]"
            />
            {busca && (
              <button onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A89F91]">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Título + Banner Rotativo Automático dos Mais Vendidos */}
      <section className="px-4 pt-4">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-[#C5A059]">
              {config?.nome_restaurante || "Experiência Gastronômica"}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl text-[#F5F0E6] leading-tight">
              Nosso Cardápio
            </h1>
          </div>
          <span className="text-[11px] text-[#A89F91] italic hidden sm:inline">
            Escolha o que mais combina com você
          </span>
        </div>

        <div className="relative h-56 sm:h-64 rounded-3xl overflow-hidden bg-[#12100E] border border-[#C5A059]/35 shadow-2xl">
          {slidesHero.length > 0 && (
            <>
              {slidesHero[slideAtual]?.imagem_url ? (
                <img
                  key={slidesHero[slideAtual].id}
                  src={slidesHero[slideAtual].imagem_url}
                  alt={slidesHero[slideAtual].nome}
                  className="w-full h-full object-cover opacity-65 scale-105 transition-all duration-700"
                />
              ) : (
                <div
                  className="w-full h-full opacity-45"
                  style={{ background: "radial-gradient(circle at 75% 30%, rgba(212, 175, 55, 0.35), #090807 75%)" }}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-[#090807]/95 via-[#090807]/65 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090807]/90 via-transparent to-black/20" />

              <div className="absolute inset-0 p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <span className="bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#D4AF37] text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full inline-flex items-center gap-1.5">
                    <Flame className="w-3 h-3" /> Mais Pedido da Casa
                  </span>
                </div>

                <div className="max-w-[78%] space-y-1.5">
                  <h2 className="font-serif text-2xl sm:text-3xl text-[#F5F0E6] leading-tight line-clamp-2">
                    {slidesHero[slideAtual]?.nome}
                  </h2>
                  <p className="text-xs text-[#C2B9AC] line-clamp-1 font-light">
                    {slidesHero[slideAtual]?.descricao || "Feito com ingredientes selecionados"}
                  </p>
                  <div className="pt-2 flex items-center gap-3">
                    <button
                      onClick={() => abrirModalPrato(slidesHero[slideAtual])}
                      className="bg-gradient-to-r from-[#C5A059] to-[#D4AF37] hover:brightness-110 text-[#090807] text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-1.5 transition active:scale-95"
                    >
                      Peça agora <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-semibold text-sm text-[#E5D3B3]">
                      R$ {Number(slidesHero[slideAtual]?.preco || 0).toFixed(2).replace(".", ",")}
                    </span>
                  </div>
                </div>

                {slidesHero.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    {slidesHero.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSlideAtual(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          slideAtual === idx ? "w-6 bg-[#D4AF37]" : "w-1.5 bg-zinc-600"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {slidesHero.length > 1 && (
                <>
                  <button
                    onClick={() => setSlideAtual((prev) => (prev - 1 + slidesHero.length) % slidesHero.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/60 border border-white/15 text-white flex items-center justify-center"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setSlideAtual((prev) => (prev + 1) % slidesHero.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/60 border border-white/15 text-white flex items-center justify-center"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </section>
{/* Cards Quadrados de Categorias */}
      <div id="secao-cardapio" className="px-4 pt-5 pb-2">
        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
          <button
            onClick={() => setCategoriaAtiva("todas")}
            className={`w-24 h-24 shrink-0 rounded-2xl border p-2.5 flex flex-col items-center justify-center gap-2 transition ${
              categoriaAtiva === "todas"
                ? "border-[#D4AF37] bg-gradient-to-b from-[#D4AF37]/25 to-[#14120F] text-[#F5F0E6] shadow-[0_0_20px_rgba(212,175,55,0.2)]"
                : "border-zinc-800/90 bg-[#14120F] text-[#A89F91] hover:border-[#C5A059]/40"
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-[#1D1914] border border-[#C5A059]/30 flex items-center justify-center text-[#D4AF37]">
              <Flame className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-semibold tracking-tight text-center leading-tight">
              Ver Tudo
            </span>
          </button>

          {categorias.map((cat) => {
            const ativa = categoriaAtiva === cat.id;
            const fotoCat = itens.find((i) => i.categoria_id === cat.id && i.imagem_url)?.imagem_url;
            return (
              <button
                key={cat.id}
                onClick={() => setCategoriaAtiva(cat.id)}
                className={`w-24 h-24 shrink-0 rounded-2xl border p-2.5 flex flex-col items-center justify-center gap-2 transition ${
                  ativa
                    ? "border-[#D4AF37] bg-gradient-to-b from-[#D4AF37]/25 to-[#14120F] text-[#F5F0E6] shadow-[0_0_20px_rgba(212,175,55,0.2)]"
                    : "border-zinc-800/90 bg-[#14120F] text-[#A89F91] hover:border-[#C5A059]/40"
                }`}
              >
                {fotoCat ? (
                  <img src={fotoCat} alt={cat.nome} className="w-9 h-9 rounded-xl object-cover border border-white/10" />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-[#1D1914] border border-[#C5A059]/30 flex items-center justify-center text-[#D4AF37]">
                    <UtensilsCrossed className="w-4 h-4" />
                  </div>
                )}
                <span className="text-[11px] font-semibold tracking-tight text-center leading-tight line-clamp-1">
                  {cat.nome}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {/* Vitrine Mais Pedidos quando está em Ver Tudo */}
      {itensMaisPedidos.length > 0 && categoriaAtiva === "todas" && !busca && (
        <section className="px-4 pt-5 pb-2">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <h2 className="font-serif text-xl text-[#F5F0E6]">Mais Pedidos</h2>
              <span className="h-[1px] w-12 bg-[#C5A059]/50" />
            </div>
            <span className="text-[10px] uppercase tracking-widest text-[#C5A059]">Favoritos</span>
          </div>

          <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2">
            {itensMaisPedidos.map((dest) => (
              <div
                key={dest.id}
                onClick={() => abrirModalPrato(dest)}
                className="w-44 shrink-0 bg-[#12100E] rounded-2xl border border-[#C5A059]/25 hover:border-[#D4AF37]/70 overflow-hidden cursor-pointer transition group"
              >
                <div className="h-28 bg-[#1A1714] relative">
                  {dest.imagem_url ? (
                    <img src={dest.imagem_url} alt={dest.nome} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#C5A059]/30">
                      <UtensilsCrossed className="w-6 h-6" />
                    </div>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      adicionarRapido(dest);
                    }}
                    className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-[#D4AF37] text-[#090807] shadow-lg flex items-center justify-center"
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                  </button>
                </div>
                <div className="p-3">
                  <h3 className="font-serif text-sm text-[#F5F0E6] line-clamp-1">{dest.nome}</h3>
                  <p className="font-semibold text-xs text-[#D4AF37] mt-1">
                    R$ {Number(dest.preco).toFixed(2).replace(".", ",")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Título da Seção + Lista Completa */}
      <div className="px-4 pt-5 pb-2">
        <div className="flex items-center gap-3">
          <h2 className="font-serif text-2xl text-[#F5F0E6]">
            {categoriaSelecionadaObj ? categoriaSelecionadaObj.nome : "Cardápio Completo"}
          </h2>
          <span className="h-[1px] flex-1 bg-gradient-to-r from-[#C5A059]/50 to-transparent" />
        </div>
      </div>

      <main className="px-4 py-2 space-y-3.5">
        {itensFiltrados.length === 0 ? (
          <div className="text-center py-16 text-[#6E665C] text-sm font-serif">
            Nenhum prato encontrado nesta seleção.
          </div>
        ) : (
          itensFiltrados.map((item) => (
            <div
              key={item.id}
              onClick={() => abrirModalPrato(item)}
              className="bg-[#12100E] hover:bg-[#161310] rounded-2xl p-3 border border-[#C5A059]/20 hover:border-[#D4AF37]/60 transition flex items-center gap-3.5 cursor-pointer group"
            >
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-[#1A1714] shrink-0 border border-white/5">
                {item.imagem_url ? (
                  <img
                    src={item.imagem_url}
                    alt={item.nome}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#C5A059]/30">
                    <UtensilsCrossed className="w-7 h-7" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                <div>
                  <h3 className="font-serif text-lg text-[#F5F0E6] leading-snug truncate">{item.nome}</h3>
                  {item.descricao && (
                    <p className="text-xs text-[#A89F91] mt-1 line-clamp-2 leading-relaxed font-light">{item.descricao}</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 mt-3 pt-1">
                  <div>
                    <span className="font-semibold text-base text-[#E5D3B3]">
                      R$ {Number(item.preco).toFixed(2).replace(".", ",")}
                    </span>
                    {item.tempo_preparo_minutos && (
                      <span className="ml-2.5 inline-flex items-center gap-1 text-[10px] text-[#6E665C]">
                        <Clock className="w-3 h-3" /> {item.tempo_preparo_minutos}m
                      </span>
                    )}
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      adicionarRapido(item);
                    }}
                    className="border border-[#C5A059]/55 hover:border-[#D4AF37] bg-[#181511] hover:bg-[#D4AF37] text-[#F5F0E6] hover:text-[#090807] text-xs font-medium px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition shrink-0"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#D4AF37] group-hover:text-current" /> Adicionar
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </main>

      {/* Barra Inferior Fixa */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 max-w-2xl mx-auto bg-[#0D0B09]/95 backdrop-blur-lg border-t border-[#C5A059]/25 px-4 py-2.5 flex items-center justify-between gap-2">
        <a
          href="#topo-menu"
          onClick={() => setAbaAberta("nenhuma")}
          className="flex flex-col items-center justify-center px-3 py-1 text-[#A89F91] hover:text-[#D4AF37] transition"
        >
          <Home className="w-4 h-4 text-[#D4AF37]" />
          <span className="text-[10px] mt-1 tracking-wide">Início</span>
        </a>

        <a
          href="#secao-cardapio"
          onClick={() => setAbaAberta("nenhuma")}
          className="flex flex-col items-center justify-center px-3 py-1 text-[#A89F91] hover:text-[#D4AF37] transition"
        >
          <LayoutGrid className="w-4 h-4" />
          <span className="text-[10px] mt-1 tracking-wide">Cardápio</span>
        </a>

        <button
          onClick={() => setAbaAberta("comanda")}
          className="flex flex-col items-center justify-center px-3 py-1 text-[#A89F91] hover:text-[#D4AF37] transition relative"
        >
          <Receipt className="w-4 h-4" />
          <span className="text-[10px] mt-1 tracking-wide">Pedidos</span>
          {pedidosMesa.length > 0 && (
            <span className="absolute top-0.5 right-2 w-2 h-2 rounded-full bg-[#D4AF37]" />
          )}
        </button>

        <button
          onClick={() => setAbaAberta("sacola")}
          className="bg-gradient-to-r from-[#C5A059] to-[#D4AF37] text-[#090807] font-bold px-4 py-2.5 rounded-xl flex items-center gap-2.5 shadow-lg shadow-[#C5A059]/15 transition active:scale-95"
        >
          <div className="relative">
            <ShoppingBag className="w-4 h-4" />
            {qtdTotalSacola > 0 && (
              <span className="absolute -top-2 -right-2 bg-[#090807] text-[#D4AF37] text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center">
                {qtdTotalSacola}
              </span>
            )}
          </div>
          <span className="text-xs tracking-tight">
            {totalSacola > 0 ? `R$ ${totalSacola.toFixed(2).replace(".", ",")}` : "Sacola"}
          </span>
        </button>
      </nav>
      {/* Modal Info & Wi-Fi */}
      {abaAberta === "info" && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#12100E] border border-[#C5A059]/35 w-full max-w-sm rounded-3xl p-6 space-y-5 shadow-2xl text-[#F5F0E6]">
            <div className="flex justify-between items-center border-b border-[#C5A059]/15 pb-3">
              <h2 className="font-serif text-xl">{config?.nome_restaurante || "Sobre a Casa"}</h2>
              <button onClick={() => setAbaAberta("nenhuma")} className="p-1.5 rounded-full bg-zinc-900 text-[#A89F91]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              {config?.endereco && (
                <div className="flex items-start gap-3 p-3 rounded-xl bg-[#181512] border border-zinc-800/80">
                  <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                  <span className="text-[#C2B9AC]">{config.endereco}</span>
                </div>
              )}
              {config?.instagram && (
                <a href={`https://instagram.com{config.instagram.replace("@", "")}`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-3 rounded-xl bg-[#181512] border border-zinc-800/80">
                  <span className="flex items-center gap-2.5 font-medium"><Globe className="w-4 h-4 text-[#D4AF37]" /> Instagram ({config.instagram})</span>
                  <ChevronRight className="w-4 h-4 text-[#6E665C]" />
                </a>
              )}
              {config?.whatsapp && (
                <a href={`https://wa.me{config.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-3 rounded-xl bg-[#181512] border border-zinc-800/80">
                  <span className="flex items-center gap-2.5 font-medium"><Phone className="w-4 h-4 text-[#D4AF37]" /> WhatsApp</span>
                  <ChevronRight className="w-4 h-4 text-[#6E665C]" />
                </a>
              )}
              {config?.link_avaliacao && (
                <a href={config.link_avaliacao} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-3 rounded-xl bg-[#181512] border border-[#C5A059]/35">
                  <span className="flex items-center gap-2.5 font-medium text-[#E5D3B3]"><Star className="w-4 h-4 text-[#D4AF37]" /> Avaliar Experiência</span>
                  <ChevronRight className="w-4 h-4 text-[#D4AF37]" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {abaAberta === "wifi" && config?.wifi_nome && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#12100E] border border-[#C5A059]/35 w-full max-w-sm rounded-3xl p-6 text-center space-y-4 shadow-2xl">
            <Wifi className="w-7 h-7 text-[#D4AF37] mx-auto" />
            <h2 className="font-serif text-xl text-[#F5F0E6]">Wi-Fi Cortesia</h2>
            <div className="bg-[#181512] border border-zinc-800 rounded-2xl p-4 space-y-2 text-left text-xs">
              <p className="text-[#A89F91]">Rede: <strong className="text-[#F5F0E6]">{config.wifi_nome}</strong></p>
              {config.wifi_senha && <p className="text-[#A89F91]">Senha: <strong className="text-[#E5D3B3]">{config.wifi_senha}</strong></p>}
            </div>
            {config.wifi_senha && (
              <button onClick={copiarWifi} className="w-full bg-gradient-to-r from-[#C5A059] to-[#D4AF37] text-[#090807] font-bold py-3 rounded-xl flex items-center justify-center gap-2 text-xs uppercase tracking-wider">
                {wifiCopiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {wifiCopiado ? "Senha Copiada" : "Copiar Senha"}
              </button>
            )}
            <button onClick={() => setAbaAberta("nenhuma")} className="text-xs text-[#6E665C]">Fechar</button>
          </div>
        </div>
      )}

      {/* Modal Detalhes do Prato */}
      {itemModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="bg-[#12100E] border border-[#C5A059]/30 w-full max-w-lg rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="relative h-56 bg-[#1A1714] shrink-0">
              {itemModal.imagem_url ? (
                <img src={itemModal.imagem_url} alt={itemModal.nome} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#C5A059]/30"><UtensilsCrossed className="w-12 h-12" /></div>
              )}
              <button onClick={() => setItemModal(null)} className="absolute top-4 right-4 bg-[#090807]/80 border border-[#C5A059]/35 p-2 rounded-full text-[#F5F0E6]"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto">
              <div>
                <h2 className="font-serif text-2xl text-[#F5F0E6]">{itemModal.nome}</h2>
                {itemModal.descricao && <p className="text-xs text-[#A89F91] mt-1 font-light">{itemModal.descricao}</p>}
                <p className="text-xl font-semibold text-[#D4AF37] mt-2">R$ {Number(itemModal.preco).toFixed(2).replace(".", ",")}</p>
              </div>
              {adicionaisDoPratoModal.length > 0 && (
                <div className="space-y-2 border-t border-[#C5A059]/15 pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#C5A059]">Personalize seu Prato</p>
                  {adicionaisDoPratoModal.map((adic) => {
                    const marcado = adicionaisSelecionados.some((a) => a.id === adic.id);
                    return (
                      <label key={adic.id} onClick={() => alternarAdicional(adic)} className={`flex justify-between items-center p-3 rounded-xl border cursor-pointer ${marcado ? "border-[#D4AF37] bg-[#1D1914]" : "border-zinc-800 bg-[#161411]"}`}>
                        <span className="text-xs font-medium text-[#F5F0E6]">{adic.nome}</span>
                        <span className="text-xs font-semibold text-[#D4AF37]">+ R$ {Number(adic.preco).toFixed(2).replace(".", ",")}</span>
                      </label>
                    );
                  })}
                </div>
              )}
              <textarea rows={2} value={obsModal} onChange={(e) => setObsModal(e.target.value)} placeholder="Observações ao Chef..." className="w-full bg-[#161411] border border-zinc-800 rounded-xl p-3 text-xs text-[#F5F0E6] outline-none" />
              <div className="flex items-center gap-3 pt-1">
                <div className="flex items-center bg-[#161411] border border-zinc-800 rounded-xl px-2.5 py-2 gap-3">
                  <button onClick={() => setQtdModal(Math.max(1, qtdModal - 1))} className="p-1 text-[#A89F91]"><Minus className="w-4 h-4" /></button>
                  <span className="font-bold text-sm w-4 text-center">{qtdModal}</span>
                  <button onClick={() => setQtdModal(qtdModal + 1)} className="p-1 text-[#A89F91]"><Plus className="w-4 h-4" /></button>
                </div>
                <button onClick={confirmarModal} className="flex-1 bg-gradient-to-r from-[#C5A059] to-[#D4AF37] text-[#090807] font-bold py-3.5 rounded-xl flex items-center justify-between px-4 text-xs uppercase tracking-wider">
                  <span>Adicionar</span>
                  <span>R$ {((Number(itemModal.preco) + somaAdicsModal) * qtdModal).toFixed(2).replace(".", ",")}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Drawer Sacola */}
      {abaAberta === "sacola" && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="bg-[#12100E] border border-[#C5A059]/35 w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-6 max-h-[88vh] flex flex-col justify-between">
            <div className="flex justify-between items-center border-b border-[#C5A059]/15 pb-3">
              <h2 className="font-serif text-xl text-[#F5F0E6]">Seu Pedido</h2>
              <button onClick={() => setAbaAberta("nenhuma")} className="p-1.5 bg-zinc-900 rounded-full text-[#A89F91]"><X className="w-4 h-4" /></button>
            </div>
            <div className="overflow-y-auto py-4 space-y-3 flex-1">
              {sacola.length === 0 ? (
                <p className="text-center text-[#6E665C] text-xs py-12 font-serif">Sua sacola está vazia.</p>
              ) : (
                <>
                  {sacola.map((el) => (
                    <div key={el.uid} className="flex justify-between items-center bg-[#181512] p-3.5 rounded-2xl border border-zinc-800/80">
                      <div className="pr-2">
                        <p className="font-serif text-sm text-[#F5F0E6]">{el.item.nome}</p>
                        {el.adicionais?.length > 0 && <p className="text-[11px] text-[#C5A059]">+ {el.adicionais.map((a: any) => a.nome).join(", ")}</p>}
                        {el.observacoes && <p className="text-[11px] text-amber-400">Obs: {el.observacoes}</p>}
                        <p className="text-xs font-semibold text-[#D4AF37] mt-1">R$ {(el.precoUnitarioFinal * el.quantidade).toFixed(2).replace(".", ",")}</p>
                      </div>
                      <div className="flex items-center gap-2 bg-[#090807] border border-zinc-800 rounded-xl px-2 py-1">
                        <button onClick={() => alterarQtdSacola(el.uid, -1)} className="p-1 text-[#A89F91]"><Minus className="w-3.5 h-3.5" /></button>
                        <span className="text-xs font-bold w-4 text-center">{el.quantidade}</span>
                        <button onClick={() => alterarQtdSacola(el.uid, 1)} className="p-1 text-[#A89F91]">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <input
                    type="text"
                    value={obsGeral}
                    onChange={(e) => setObsGeral(e.target.value)}
                    placeholder="Observação geral (opcional)..."
                    className="w-full bg-[#161411] border border-zinc-800 rounded-xl p-3 text-xs text-[#F5F0E6] outline-none"
                  />
                </>
              )}
            </div>

            {sacola.length > 0 && (
              <div className="border-t border-[#C5A059]/15 pt-4 space-y-3">
                <div className="flex justify-between font-serif text-lg text-[#F5F0E6]">
                  <span>Total</span>
                  <span className="text-[#D4AF37]">R$ {totalSacola.toFixed(2).replace(".", ",")}</span>
                </div>
                <button
                  onClick={enviarPedido}
                  disabled={enviando}
                  className="w-full bg-gradient-to-r from-[#C5A059] to-[#D4AF37] text-[#090807] font-bold py-4 rounded-2xl text-xs uppercase tracking-widest"
                >
                  {enviando ? "Enviando..." : "Confirmar Pedido"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Drawer Comanda */}
      {abaAberta === "comanda" && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="bg-[#12100E] border border-[#C5A059]/35 w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-6 max-h-[88vh] flex flex-col justify-between">
            <div className="flex justify-between items-center border-b border-[#C5A059]/15 pb-3">
              <h2 className="font-serif text-xl text-[#F5F0E6]">Comanda • Mesa {String(mesa.numero).padStart(2, "0")}</h2>
              <button onClick={() => setAbaAberta("nenhuma")} className="p-1.5 bg-zinc-900 rounded-full text-[#A89F91]"><X className="w-4 h-4" /></button>
            </div>
            <div className="overflow-y-auto py-4 space-y-4 flex-1">
              {pedidosMesa.length === 0 ? (
                <p className="text-center text-[#6E665C] text-xs py-12 font-serif">Nenhum pedido realizado ainda.</p>
              ) : (
                pedidosMesa.map((ped, idx) => {
                  const passo = ped.status === "novo" ? 1 : ped.status === "em_preparo" ? 2 : ped.status === "pronto" ? 3 : 4;
                  return (
                    <div key={ped.id} className="bg-[#181512] border border-zinc-800/90 rounded-2xl p-4 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="font-serif text-sm text-[#F5F0E6]">Pedido #{pedidosMesa.length - idx}</span>
                        <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 text-[#D4AF37]">{ped.status.replace("_", " ")}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-medium">
                        <div className={`p-1.5 rounded-lg border ${passo >= 1 ? "border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F5F0E6]" : "border-zinc-800 text-zinc-600"}`}>Recebido</div>
                        <div className={`p-1.5 rounded-lg border ${passo >= 2 ? "border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F5F0E6]" : "border-zinc-800 text-zinc-600"}`}>Preparando</div>
                        <div className={`p-1.5 rounded-lg border ${passo >= 3 ? "border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F5F0E6]" : "border-zinc-800 text-zinc-600"}`}>Pronto</div>
                        <div className={`p-1.5 rounded-lg border ${passo >= 4 ? "border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F5F0E6]" : "border-zinc-800 text-zinc-600"}`}>Servido</div>
                      </div>
                      <ul className="space-y-1 text-xs text-[#A89F91] border-t border-zinc-800/80 pt-2">
                        {ped.itens_pedido?.map((ip: any) => (
                          <li key={ip.id} className="flex justify-between">
                            <span>{ip.quantidade}x {ip.itens_cardapio?.nome}</span>
                            <span className="text-[#E5D3B3]">R$ {(ip.quantidade * Number(ip.preco_unitario)).toFixed(2).replace(".", ",")}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })
              )}
            </div>
            {pedidosMesa.length > 0 && (
              <div className="border-t border-[#C5A059]/15 pt-4 space-y-3">
                <div className="flex justify-between font-serif text-lg text-[#F5F0E6]">
                  <span>Consumo Total</span>
                  <span className="text-[#D4AF37]">R$ {totalComanda.toFixed(2).replace(".", ",")}</span>
                </div>
                <button onClick={pedirConta} className="w-full border border-[#D4AF37] bg-[#D4AF37]/15 hover:bg-[#D4AF37] text-[#F5F0E6] hover:text-[#090807] font-bold py-3.5 rounded-2xl flex items-center justify-center gap-2 text-xs uppercase tracking-widest transition">
                  <BellRing className="w-4 h-4" /> Solicitar Fechamento da Conta
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}