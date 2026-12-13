"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  Search, Plus, Minus, ShoppingBag, Receipt, BellRing,
  Clock, X, CheckCircle2, ChefHat, Sparkles, UtensilsCrossed,
  Wifi, Globe, Phone, MapPin, Star, Copy, Check, ArrowRight, Flame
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
  const [carregando, setCarregando] = useState(true);

  const [busca, setBusca] = useState("");
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>("todas");
  const [sacola, setSacola] = useState<any[]>([]);
  const [obsGeral, setObsGeral] = useState("");

  const [itemModal, setItemModal] = useState<any>(null);
  const [qtdModal, setQtdModal] = useState(1);
  const [obsModal, setObsModal] = useState("");
  const [adicionaisSelecionados, setAdicionaisSelecionados] = useState<any[]>([]);

  const [abaAberta, setAbaAberta] = useState<"nenhuma" | "sacola" | "comanda" | "wifi">("nenhuma");
  const [wifiCopiado, setWifiCopiado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [avisoToast, setAvisoToast] = useState("");

  const corPrimaria = config?.cor_primaria || "#f97316";
  const bannerTopo = config?.capa_url || config?.banner_url;

  const mostrarToast = (msg: string) => {
    setAvisoToast(msg);
    setTimeout(() => setAvisoToast(""), 3500);
  };

  const carregarDados = async () => {
    if (!codigoUnico) return;
    const [{ data: cfg }, { data: mesaData }, { data: cats }, { data: pratos }, { data: adics }] = await Promise.all([
      supabase.from("configuracoes").select("*").limit(1).single(),
      supabase.from("mesas").select("*").eq("codigo_unico", codigoUnico).single(),
      supabase.from("categorias").select("*").order("ordem", { ascending: true }),
      supabase.from("itens_cardapio").select("*").eq("disponivel", true).order("nome"),
      supabase.from("adicionais").select("*").order("nome"),
    ]);

    if (cfg) setConfig(cfg);
    if (mesaData) {
      setMesa(mesaData);
      carregarComanda(mesaData.id);
    }
    if (cats) setCategorias(cats);
    if (pratos) setItens(pratos);
    if (adics) setAdicionaisLista(adics);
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
      .channel(`mesa-cliente-${mesa.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "pedidos", filter: `mesa_id=eq.${mesa.id}` }, () =>
        carregarComanda(mesa.id)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [mesa?.id]);

  const itensDestaque = useMemo(() => itens.filter((i) => i.destaque), [itens]);

  const itensFiltrados = useMemo(() => {
    return itens.filter((item) => {
      const bateCategoria = categoriaAtiva === "todas" || item.categoria_id === categoriaAtiva;
      const bateBusca =
        item.nome.toLowerCase().includes(busca.toLowerCase()) ||
        (item.descricao && item.descricao.toLowerCase().includes(busca.toLowerCase()));
      return bateCategoria && bateBusca;
    });
  }, [itens, categoriaAtiva, busca]);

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
    mostrarToast(`+1 ${item.nome} no carrinho`);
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
    mostrarToast(`${qtdModal}x ${itemModal.nome} adicionado!`);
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
      mostrarToast("Pedido enviado para a cozinha!");
    }
    setEnviando(false);
  };

  const pedirConta = async () => {
    if (!mesa) return;
    await supabase.from("mesas").update({ status: "aguardando_pagamento" }).eq("id", mesa.id);
    setMesa({ ...mesa, status: "aguardando_pagamento" });
    mostrarToast("Garçom chamado para fechar sua conta!");
  };

  const copiarWifi = () => {
    if (!config?.wifi_senha) return;
    navigator.clipboard.writeText(config.wifi_senha);
    setWifiCopiado(true);
    setTimeout(() => setWifiCopiado(false), 2500);
  };if (carregando) {
    return (
      <div className="min-h-screen bg-[#09090b] flex flex-col items-center justify-center p-6 text-zinc-400">
        <UtensilsCrossed className="w-10 h-10 animate-bounce mb-3" style={{ color: corPrimaria }} />
        <p className="text-sm font-medium animate-pulse">Preparando o cardápio...</p>
      </div>
    );
  }

  if (!mesa) {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-6 text-center text-white">
        <div className="bg-[#121215] p-8 rounded-3xl border border-zinc-800 max-w-sm">
          <h1 className="text-xl font-bold mb-2">Mesa não encontrada</h1>
          <p className="text-sm text-zinc-400">Escaneie novamente o QR Code da sua mesa.</p>
        </div>
      </div>
    );
  }

  const adicionaisDoPratoModal = itemModal ? adicionaisLista.filter((a) => a.item_id === itemModal.id) : [];
  const somaAdicsModal = adicionaisSelecionados.reduce((acc, a) => acc + Number(a.preco), 0);

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 pb-32 max-w-2xl mx-auto border-x border-zinc-900/80 relative">
      {avisoToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-zinc-900/95 backdrop-blur-md border border-zinc-700 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          {avisoToast}
        </div>
      )}

      {/* Hero Cinematográfico */}
      <div className="relative h-72 sm:h-80 bg-zinc-950 overflow-hidden">
        {bannerTopo ? (
          <img src={bannerTopo} alt="Capa" className="w-full h-full object-cover opacity-65 scale-105" />
        ) : (
          <div className="w-full h-full opacity-35" style={{ background: `radial-gradient(circle at top right, ${corPrimaria}, #09090b)` }} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/55 to-black/30" />

        <div className="absolute top-4 left-4 right-4 flex justify-between items-center">
          <span
            className="text-[11px] font-black uppercase tracking-widest px-3.5 py-1.5 rounded-full text-white shadow-lg"
            style={{ backgroundColor: corPrimaria }}
          >
            Mesa {String(mesa.numero).padStart(2, "0")}
          </span>

          <div className="flex items-center gap-2">
            {config?.wifi_nome && (
              <button
                onClick={() => setAbaAberta("wifi")}
                className="bg-black/60 backdrop-blur-md text-zinc-200 text-xs font-bold px-3 py-2 rounded-full border border-white/10 flex items-center gap-1.5"
              >
                <Wifi className="w-3.5 h-3.5 text-emerald-400" /> Wi-Fi
              </button>
            )}
            <button
              onClick={() => setAbaAberta("comanda")}
              className="bg-zinc-900/90 backdrop-blur-md text-white text-xs font-extrabold px-3.5 py-2 rounded-full border border-zinc-700/80 shadow-lg flex items-center gap-1.5"
            >
              <Receipt className="w-3.5 h-3.5" style={{ color: corPrimaria }} />
              Pedido {pedidosMesa.length > 0 && `(${pedidosMesa.length})`}
            </button>
          </div>
        </div>

        <div className="absolute bottom-5 left-5 right-5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Bem-vindo ao</p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white mt-0.5">
            {config?.nome_restaurante || "Cardápio Digital"}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-300 mt-1 line-clamp-1">
            {config?.slogan || "Aqui o sabor é ainda melhor!"}
          </p>
          <a
            href="#cardapio-lista"
            className="mt-4 inline-flex items-center gap-2 text-xs font-extrabold text-white px-5 py-2.5 rounded-full shadow-lg transition hover:opacity-90"
            style={{ backgroundColor: corPrimaria }}
          >
            Ver Cardápio Completo <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Atalhos Circulares (Instagram, WhatsApp, Endereço, Avaliação) */}
      {(config?.instagram || config?.whatsapp || config?.link_avaliacao || config?.endereco) && (
        <div className="px-4 py-4 grid grid-cols-4 gap-2 border-b border-zinc-900 bg-[#0d0d10]">
          {config?.instagram && (
            <a
              href={`https://instagram.com{config.instagram.replace("@", "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center text-center gap-1.5"
            >
              <div className="w-11 h-11 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-200">
                <Globe className="w-4 h-4" />
              </div>
              <span className="text-[10px] text-zinc-400 leading-tight">Nos siga no<br /><strong className="text-zinc-200">Instagram</strong></span>
            </a>
          )}
          {config?.whatsapp && (
            <a
              href={`https://wa.me{config.whatsapp.replace(/\D/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center text-center gap-1.5"
            >
              <div className="w-11 h-11 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-emerald-400">
                <Phone className="w-4 h-4" />
              </div>
              <span className="text-[10px] text-zinc-400 leading-tight">Fale conosco<br /><strong className="text-zinc-200">WhatsApp</strong></span>
            </a>
          )}
          {config?.endereco && (
            <div className="flex flex-col items-center text-center gap-1.5">
              <div className="w-11 h-11 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-200">
                <MapPin className="w-4 h-4" />
              </div>
              <span className="text-[10px] text-zinc-400 leading-tight line-clamp-2">{config.endereco}</span>
            </div>
          )}
          {config?.link_avaliacao && (
            <a
              href={config.link_avaliacao}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center text-center gap-1.5"
            >
              <div className="w-11 h-11 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-amber-400">
                <Star className="w-4 h-4" />
              </div>
              <span className="text-[10px] text-zinc-400 leading-tight">Avalie nosso<br /><strong className="text-zinc-200">Atendimento</strong></span>
            </a>
          )}
        </div>
      )}

      {/* Busca & Categorias Fixas */}
      <div id="cardapio-lista" className="sticky top-0 z-30 bg-[#09090b]/95 backdrop-blur-md border-b border-zinc-900 px-4 pt-3.5 pb-3">
        <div className="relative mb-3">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar produto..."
            className="w-full bg-[#141417] border border-zinc-800 text-sm text-white placeholder-zinc-500 rounded-2xl pl-10 pr-4 py-2.5 outline-none focus:border-zinc-600 transition"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            onClick={() => setCategoriaAtiva("todas")}
            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
              categoriaAtiva === "todas" ? "text-white shadow-lg" : "bg-[#141417] border border-zinc-800 text-zinc-400"
            }`}
            style={categoriaAtiva === "todas" ? { backgroundColor: corPrimaria } : {}}
          >
            Todos
          </button>
          {categorias.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoriaAtiva(cat.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
                categoriaAtiva === cat.id ? "text-white shadow-lg" : "bg-[#141417] border border-zinc-800 text-zinc-400"
              }`}
              style={categoriaAtiva === cat.id ? { backgroundColor: corPrimaria } : {}}
            >
              {cat.nome}
            </button>
          ))}
        </div>
      </div>
      {/* Carrossel Destaques */}
      {itensDestaque.length > 0 && categoriaAtiva === "todas" && !busca && (
        <section className="pt-5 px-4">
          <h2 className="text-sm font-black uppercase tracking-wider text-white mb-3 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-400" /> Populares da Casa
          </h2>
          <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2">
            {itensDestaque.map((dest) => (
              <div
                key={dest.id}
                onClick={() => abrirModalPrato(dest)}
                className="w-44 shrink-0 bg-[#141417] rounded-2xl border border-zinc-800/90 overflow-hidden cursor-pointer hover:border-zinc-700 transition"
              >
                <div className="h-32 bg-zinc-900 relative">
                  {dest.imagem_url ? (
                    <img src={dest.imagem_url} alt={dest.nome} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-700">
                      <UtensilsCrossed className="w-7 h-7" />
                    </div>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      adicionarRapido(dest);
                    }}
                    className="absolute bottom-2 right-2 w-7 h-7 rounded-full text-white shadow-lg flex items-center justify-center"
                    style={{ backgroundColor: corPrimaria }}
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                  </button>
                </div>
                <div className="p-3">
                  <h3 className="font-bold text-xs text-white line-clamp-1">{dest.nome}</h3>
                  <p className="font-extrabold text-sm mt-1" style={{ color: corPrimaria }}>
                    R$ {Number(dest.preco).toFixed(2).replace(".", ",")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Lista de Pratos */}
      <main className="p-4 space-y-3">
        {itensFiltrados.length === 0 ? (
          <div className="text-center py-16 text-zinc-500 text-sm">Nenhum item encontrado.</div>
        ) : (
          itensFiltrados.map((item) => (
            <div
              key={item.id}
              onClick={() => abrirModalPrato(item)}
              className="bg-[#141417] rounded-2xl p-3.5 border border-zinc-800/80 hover:border-zinc-700 transition flex justify-between gap-3.5 cursor-pointer"
            >
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-white text-base leading-snug">{item.nome}</h3>
                  {item.descricao && (
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2 leading-relaxed">{item.descricao}</p>
                  )}
                </div>

                <div className="flex items-center gap-3 mt-3">
                  <span className="font-extrabold text-base" style={{ color: corPrimaria }}>
                    R$ {Number(item.preco).toFixed(2).replace(".", ",")}
                  </span>
                  {item.tempo_preparo_minutos && (
                    <span className="flex items-center gap-1 text-[11px] text-zinc-500 font-medium">
                      <Clock className="w-3 h-3" /> {item.tempo_preparo_minutos} min
                    </span>
                  )}
                </div>
              </div>

              <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-zinc-900 shrink-0">
                {item.imagem_url ? (
                  <img src={item.imagem_url} alt={item.nome} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-zinc-700">
                    <UtensilsCrossed className="w-7 h-7" />
                  </div>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    adicionarRapido(item);
                  }}
                  aria-label="Adicionar rápido"
                  className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-full text-white shadow-lg flex items-center justify-center active:scale-90 transition"
                  style={{ backgroundColor: corPrimaria }}
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                </button>
              </div>
            </div>
          ))
        )}
      </main>

      {/* Barra Inferior Flutuante */}
      <div className="fixed bottom-0 left-0 right-0 z-30 p-3 max-w-2xl mx-auto">
        {qtdTotalSacola > 0 ? (
          <button
            onClick={() => setAbaAberta("sacola")}
            className="w-full text-white rounded-2xl p-4 shadow-2xl flex items-center justify-between font-bold transition"
            style={{ backgroundColor: corPrimaria }}
          >
            <span className="flex items-center gap-2.5">
              <span className="bg-black/25 px-2.5 py-0.5 rounded-lg text-sm font-black">{qtdTotalSacola}</span>
              <span>Ver Seu Carrinho</span>
            </span>
            <span className="text-base font-black">R$ {totalSacola.toFixed(2).replace(".", ",")}</span>
          </button>
        ) : pedidosMesa.length > 0 ? (
          <div className="flex gap-2">
            <button
              onClick={() => setAbaAberta("comanda")}
              className="flex-1 bg-[#141417] border border-zinc-700 text-white rounded-2xl py-3.5 px-4 shadow-xl flex items-center justify-between text-sm font-bold"
            >
              <span className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-amber-400" /> Acompanhar Pedido
              </span>
              <span>R$ {totalComanda.toFixed(2).replace(".", ",")}</span>
            </button>
            <button
              onClick={pedirConta}
              className="bg-emerald-600 text-white rounded-2xl px-4 py-3.5 shadow-xl text-xs font-extrabold flex items-center gap-1.5"
            >
              <BellRing className="w-4 h-4" /> Fechar Conta
            </button>
          </div>
        ) : null}
      </div>

      {/* Modal Wi-Fi */}
      {abaAberta === "wifi" && config?.wifi_nome && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#141417] border border-zinc-800 w-full max-w-sm rounded-3xl p-6 text-center space-y-4 shadow-2xl text-white">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto">
              <Wifi className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-black">Wi-Fi Grátis</h2>
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-2 text-left text-sm">
              <p><span className="text-zinc-400">Rede:</span> <strong>{config.wifi_nome}</strong></p>
              {config.wifi_senha && (
                <p><span className="text-zinc-400">Senha:</span> <strong>{config.wifi_senha}</strong></p>
              )}
            </div>
            {config.wifi_senha && (
              <button
                onClick={copiarWifi}
                className="w-full text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 text-sm"
                style={{ backgroundColor: corPrimaria }}
              >
                {wifiCopiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {wifiCopiado ? "Senha Copiada!" : "Copiar Senha"}
              </button>
            )}
            <button onClick={() => setAbaAberta("nenhuma")} className="text-xs font-bold text-zinc-500 pt-1">
              Fechar
            </button>
          </div>
        </div>
      )}{/* Modal Detalhes do Prato */}
      {itemModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="bg-[#141417] border border-zinc-800 w-full max-w-lg rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col text-white">
            <div className="relative h-56 bg-zinc-900 shrink-0">
              {itemModal.imagem_url ? (
                <img src={itemModal.imagem_url} alt={itemModal.nome} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-zinc-700">
                  <UtensilsCrossed className="w-12 h-12" />
                </div>
              )}
              <button
                onClick={() => setItemModal(null)}
                className="absolute top-4 right-4 bg-black/70 border border-zinc-700 p-2 rounded-full text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <div>
                <h2 className="text-2xl font-black text-white">{itemModal.nome}</h2>
                {itemModal.descricao && <p className="text-sm text-zinc-400 mt-1">{itemModal.descricao}</p>}
                <p className="text-xl font-extrabold mt-2" style={{ color: corPrimaria }}>
                  R$ {Number(itemModal.preco).toFixed(2).replace(".", ",")}
                </p>
              </div>

              {adicionaisDoPratoModal.length > 0 && (
                <div className="space-y-2 border-t border-zinc-800 pt-3">
                  <p className="text-xs font-extrabold uppercase text-zinc-400">Adicionais</p>
                  {adicionaisDoPratoModal.map((adic) => {
                    const marcado = adicionaisSelecionados.some((a) => a.id === adic.id);
                    return (
                      <label
                        key={adic.id}
                        onClick={() => alternarAdicional(adic)}
                        className={`flex justify-between items-center p-3 rounded-xl border cursor-pointer transition ${
                          marcado ? "border-white bg-zinc-800/80" : "border-zinc-800 bg-zinc-900/60"
                        }`}
                      >
                        <span className="text-sm font-semibold text-zinc-200">{adic.nome}</span>
                        <span className="text-xs font-extrabold" style={{ color: corPrimaria }}>
                          + R$ {Number(adic.preco).toFixed(2).replace(".", ",")}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase mb-1.5">Observações</label>
                <textarea
                  rows={2}
                  value={obsModal}
                  onChange={(e) => setObsModal(e.target.value)}
                  placeholder="Ex: Sem cebola, bem passado..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-sm text-white placeholder-zinc-600 outline-none"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl px-2 py-1.5 gap-3">
                  <button onClick={() => setQtdModal(Math.max(1, qtdModal - 1))} className="p-1 text-zinc-400">
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="font-black text-base w-5 text-center">{qtdModal}</span>
                  <button onClick={() => setQtdModal(qtdModal + 1)} className="p-1 text-zinc-400">
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={confirmarModal}
                  className="flex-1 text-white font-extrabold py-3.5 rounded-xl shadow-lg flex items-center justify-between px-4"
                  style={{ backgroundColor: corPrimaria }}
                >
                  <span>Adicionar ao Carrinho</span>
                  <span>R$ {((Number(itemModal.preco) + somaAdicsModal) * qtdModal).toFixed(2).replace(".", ",")}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Drawer Carrinho */}
      {abaAberta === "sacola" && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="bg-[#141417] border border-zinc-800 w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[88vh] flex flex-col justify-between shadow-2xl text-white">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h2 className="text-lg font-black flex items-center gap-2">
                <ShoppingBag className="w-5 h-5" style={{ color: corPrimaria }} /> Seu Carrinho
              </h2>
              <button onClick={() => setAbaAberta("nenhuma")} className="p-1.5 bg-zinc-800 rounded-full text-zinc-300">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto py-4 space-y-3 flex-1">
              {sacola.map((el) => (
                <div key={el.uid} className="flex justify-between items-center bg-zinc-900/90 p-3 rounded-2xl border border-zinc-800">
                  <div className="pr-2">
                    <p className="font-bold text-sm text-white">{el.item.nome}</p>
                    {el.adicionais?.length > 0 && (
                      <p className="text-[11px] text-zinc-400 font-medium">
                        + {el.adicionais.map((a: any) => a.nome).join(", ")}
                      </p>
                    )}
                    {el.observacoes && <p className="text-xs text-amber-400 mt-0.5">Obs: {el.observacoes}</p>}
                    <p className="text-xs font-extrabold mt-1" style={{ color: corPrimaria }}>
                      R$ {(el.precoUnitarioFinal * el.quantidade).toFixed(2).replace(".", ",")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-xl px-2 py-1">
                    <button onClick={() => alterarQtdSacola(el.uid, -1)} className="p-1 text-zinc-400">
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-black w-4 text-center">{el.quantidade}</span>
                    <button onClick={() => alterarQtdSacola(el.uid, 1)} className="p-1 text-zinc-400">
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="pt-2">
                <label className="block text-xs font-bold text-zinc-400 uppercase mb-1">Observação geral (opcional)</label>
                <input
                  type="text"
                  value={obsGeral}
                  onChange={(e) => setObsGeral(e.target.value)}
                  placeholder="Ex: Trazer talheres extras..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-sm text-white outline-none"
                />
              </div>
            </div>

            <div className="border-t border-zinc-800 pt-4 space-y-3">
              <div className="flex justify-between font-black text-lg">
                <span>Total</span>
                <span>R$ {totalSacola.toFixed(2).replace(".", ",")}</span>
              </div>
              <button
                onClick={enviarPedido}
                disabled={enviando}
                className="w-full text-white font-black py-4 rounded-2xl shadow-lg text-base"
                style={{ backgroundColor: corPrimaria }}
              >
                {enviando ? "Enviando..." : "Finalizar Pedido →"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer Acompanhar Pedido com Timeline */}
      {abaAberta === "comanda" && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="bg-[#141417] border border-zinc-800 w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[88vh] flex flex-col justify-between shadow-2xl text-white">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h2 className="text-lg font-black flex items-center gap-2">
                <Receipt className="w-5 h-5" style={{ color: corPrimaria }} /> Acompanhe seu Pedido
              </h2>
              <button onClick={() => setAbaAberta("nenhuma")} className="p-1.5 bg-zinc-800 rounded-full text-zinc-300">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto py-4 space-y-4 flex-1">
              {pedidosMesa.length === 0 ? (
                <p className="text-center text-zinc-500 text-sm py-10">Nenhum pedido enviado ainda.</p>
              ) : (
                pedidosMesa.map((ped, idx) => {
                  const passo = ped.status === "novo" ? 1 : ped.status === "em_preparo" ? 2 : ped.status === "pronto" ? 3 : 4;
                  return (
                    <div key={ped.id} className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-black text-white">Pedido #{pedidosMesa.length - idx}</span>
                        <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          {ped.status.replace("_", " ")}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-bold pt-1">
                        <div className={`p-1.5 rounded-lg ${passo >= 1 ? "bg-emerald-500/20 text-emerald-300" : "bg-zinc-800 text-zinc-500"}`}>Recebido</div>
                        <div className={`p-1.5 rounded-lg ${passo >= 2 ? "bg-amber-500/20 text-amber-300" : "bg-zinc-800 text-zinc-500"}`}>Preparando</div>
                        <div className={`p-1.5 rounded-lg ${passo >= 3 ? "bg-blue-500/20 text-blue-300" : "bg-zinc-800 text-zinc-500"}`}>Pronto</div>
                        <div className={`p-1.5 rounded-lg ${passo >= 4 ? "bg-purple-500/20 text-purple-300" : "bg-zinc-800 text-zinc-500"}`}>Entregue</div>
                      </div>

                      <ul className="space-y-1 text-xs text-zinc-400 border-t border-zinc-800 pt-2">
                        {ped.itens_pedido?.map((ip: any) => (
                          <li key={ip.id} className="flex justify-between">
                            <span>{ip.quantidade}x {ip.itens_cardapio?.nome}</span>
                            <span className="font-semibold text-zinc-200">R$ {(ip.quantidade * Number(ip.preco_unitario)).toFixed(2).replace(".", ",")}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })
              )}
            </div>

            {pedidosMesa.length > 0 && (
              <div className="border-t border-zinc-800 pt-4 space-y-3">
                <div className="flex justify-between font-black text-lg">
                  <span>Consumo Total</span>
                  <span>R$ {totalComanda.toFixed(2).replace(".", ",")}</span>
                </div>
                <button
                  onClick={pedirConta}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3.5 rounded-2xl shadow-lg flex items-center justify-center gap-2 text-sm"
                >
                  <BellRing className="w-4 h-4" /> Chamar Garçom para Fechar Conta
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}