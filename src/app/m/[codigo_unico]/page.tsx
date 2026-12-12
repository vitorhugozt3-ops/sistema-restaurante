"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  Search, Plus, Minus, ShoppingBag, Receipt, BellRing,
  Clock, X, CheckCircle2, ChefHat, Sparkles, UtensilsCrossed
} from "lucide-react";

export default function CardapioDigitalMesa() {
  const params = useParams();
  const codigoUnico = params?.codigo_unico as string;

  const [config, setConfig] = useState<any>(null);
  const [mesa, setMesa] = useState<any>(null);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [itens, setItens] = useState<any[]>([]);
  const [pedidosMesa, setPedidosMesa] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(true);

  const [busca, setBusca] = useState("");
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>("todas");
  const [sacola, setSacola] = useState<any[]>([]);
  const [obsGeral, setObsGeral] = useState("");

  const [itemModal, setItemModal] = useState<any>(null);
  const [qtdModal, setQtdModal] = useState(1);
  const [obsModal, setObsModal] = useState("");

  const [abaAberta, setAbaAberta] = useState<"nenhuma" | "sacola" | "comanda">("nenhuma");
  const [enviando, setEnviando] = useState(false);
  const [avisoToast, setAvisoToast] = useState("");

  const corPrimaria = config?.cor_primaria || "#ea580c";

  const mostrarToast = (msg: string) => {
    setAvisoToast(msg);
    setTimeout(() => setAvisoToast(""), 3500);
  };

  const carregarDados = async () => {
    if (!codigoUnico) return;

    const [{ data: cfg }, { data: mesaData }, { data: cats }, { data: pratos }] = await Promise.all([
      supabase.from("configuracoes").select("*").limit(1).single(),
      supabase.from("mesas").select("*").eq("codigo_unico", codigoUnico).single(),
      supabase.from("categorias").select("*").order("ordem", { ascending: true }),
      supabase.from("itens_cardapio").select("*").eq("disponivel", true).order("nome"),
    ]);

    if (cfg) setConfig(cfg);
    if (mesaData) {
      setMesa(mesaData);
      carregarComanda(mesaData.id);
    }
    if (cats) setCategorias(cats);
    if (pratos) setItens(pratos);
    setCarregando(false);
  };

  const carregarComanda = async (mesaId: string) => {
    const { data } = await supabase
      .from("pedidos")
      .select("*, itens_pedido(id, quantidade, preco_unitario, observacoes, itens_cardapio(nome))")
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

  const itensFiltrados = useMemo(() => {
    return itens.filter((item) => {
      const bateCategoria = categoriaAtiva === "todas" || item.categoria_id === categoriaAtiva;
      const bateBusca =
        item.nome.toLowerCase().includes(busca.toLowerCase()) ||
        (item.descricao && item.descricao.toLowerCase().includes(busca.toLowerCase()));
      return bateCategoria && bateBusca;
    });
  }, [itens, categoriaAtiva, busca]);

  const adicionarRapido = (item: any) => {
    setSacola((prev) => {
      const idx = prev.findIndex((i) => i.item.id === item.id && !i.observacoes);
      if (idx > -1) {
        const copia = [...prev];
        copia[idx].quantidade += 1;
        return copia;
      }
      return [...prev, { uid: crypto.randomUUID(), item, quantidade: 1, observacoes: "" }];
    });
    mostrarToast(`+1 ${item.nome} na sacola`);
  };

  const confirmarModal = () => {
    if (!itemModal) return;
    setSacola((prev) => [
      ...prev,
      { uid: crypto.randomUUID(), item: itemModal, quantidade: qtdModal, observacoes: obsModal.trim() },
    ]);
    mostrarToast(`${qtdModal}x ${itemModal.nome} adicionado!`);
    setItemModal(null);
    setQtdModal(1);
    setObsModal("");
  };

  const alterarQtdSacola = (uid: string, delta: number) => {
    setSacola((prev) =>
      prev
        .map((entry) => (entry.uid === uid ? { ...entry, quantidade: entry.quantidade + delta } : entry))
        .filter((entry) => entry.quantidade > 0)
    );
  };

  const totalSacola = sacola.reduce((acc, el) => acc + Number(el.item.preco) * el.quantidade, 0);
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
        preco_unitario: el.item.preco,
        observacoes: el.observacoes || null,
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
  if (carregando) {
    return (
      <div className="min-h-screen bg-neutral-50 flex flex-col items-center justify-center p-6">
        <UtensilsCrossed className="w-10 h-10 text-neutral-400 animate-bounce mb-3" />
        <p className="text-neutral-500 font-medium animate-pulse">Preparando o cardápio...</p>
      </div>
    );
  }

  if (!mesa) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-3xl shadow-sm border max-w-sm">
          <h1 className="text-xl font-bold text-neutral-800 mb-2">Mesa não encontrada</h1>
          <p className="text-sm text-neutral-500">Escaneie novamente o QR Code da sua mesa.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 pb-28 max-w-2xl mx-auto shadow-xl shadow-neutral-200/60 relative">
      {/* Toast Flutuante */}
      {avisoToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-neutral-900 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 animate-fade-in">
          <Sparkles className="w-4 h-4 text-amber-400" />
          {avisoToast}
        </div>
      )}

      {/* Banner de Capa Estilo App */}
      <div className="relative h-48 sm:h-56 bg-neutral-900 overflow-hidden">
        {config?.capa_url ? (
          <img src={config.capa_url} alt="Capa" className="w-full h-full object-cover opacity-80" />
        ) : (
          <div className="w-full h-full opacity-90" style={{ backgroundColor: corPrimaria }} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

        <div className="absolute top-4 right-4 flex items-center gap-2">
          <button
            onClick={() => setAbaAberta("comanda")}
            className="bg-white/95 backdrop-blur text-neutral-900 text-xs font-extrabold px-3.5 py-2 rounded-full shadow flex items-center gap-1.5"
          >
            <Receipt className="w-3.5 h-3.5" style={{ color: corPrimaria }} />
            Comanda {pedidosMesa.length > 0 && `(${pedidosMesa.length})`}
          </button>
        </div>

        <div className="absolute bottom-4 left-4 right-4 text-white">
          <span
            className="inline-block text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full mb-2 text-white shadow"
            style={{ backgroundColor: corPrimaria }}
          >
            Mesa {String(mesa.numero).padStart(2, "0")}
          </span>
          <h1 className="text-2xl font-black tracking-tight leading-tight">
            {config?.nome_restaurante || "Cardápio Digital"}
          </h1>
          {config?.slogan && <p className="text-xs text-neutral-200 mt-0.5 line-clamp-1">{config.slogan}</p>}
        </div>
      </div>

      {/* Barra Fixa de Busca e Categorias */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-neutral-200/80 px-4 pt-3 pb-2.5 shadow-sm">
        <div className="relative mb-3">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar prato, bebida ou ingrediente..."
            className="w-full bg-neutral-100 text-sm rounded-2xl pl-10 pr-4 py-2.5 outline-none focus:ring-2 transition"
            style={{ "--tw-ring-color": corPrimaria } as any}
          />
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            onClick={() => setCategoriaAtiva("todas")}
            className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
              categoriaAtiva === "todas" ? "text-white shadow-sm" : "bg-neutral-100 text-neutral-600"
            }`}
            style={categoriaAtiva === "todas" ? { backgroundColor: corPrimaria } : {}}
          >
            Todos
          </button>
          {categorias.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoriaAtiva(cat.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                categoriaAtiva === cat.id ? "text-white shadow-sm" : "bg-neutral-100 text-neutral-600"
              }`}
              style={categoriaAtiva === cat.id ? { backgroundColor: corPrimaria } : {}}
            >
              {cat.nome}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Pratos */}
      <main className="p-4 space-y-3">
        {itensFiltrados.length === 0 ? (
          <div className="text-center py-16 text-neutral-400 text-sm">Nenhum item encontrado.</div>
        ) : (
          itensFiltrados.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                setItemModal(item);
                setQtdModal(1);
                setObsModal("");
              }}
              className="bg-white rounded-2xl p-3.5 border border-neutral-100 shadow-sm hover:shadow-md transition flex justify-between gap-3.5 cursor-pointer active:scale-[0.99]"
            >
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-neutral-900 text-base leading-snug">{item.nome}</h3>
                  {item.descricao && (
                    <p className="text-xs text-neutral-500 mt-1 line-clamp-2 leading-relaxed">{item.descricao}</p>
                  )}
                </div>

                <div className="flex items-center gap-3 mt-3">
                  <span className="font-extrabold text-base" style={{ color: corPrimaria }}>
                    R$ {Number(item.preco).toFixed(2).replace(".", ",")}
                  </span>
                  {item.tempo_preparo_minutos && (
                    <span className="flex items-center gap-1 text-[11px] text-neutral-400 font-medium">
                      <Clock className="w-3 h-3" /> {item.tempo_preparo_minutos} min
                    </span>
                  )}
                </div>
              </div>

              <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-neutral-100 shrink-0">
                {item.imagem_url ? (
                  <img src={item.imagem_url} alt={item.nome} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-neutral-300">
                    <UtensilsCrossed className="w-7 h-7" />
                  </div>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    adicionarRapido(item);
                  }}
                  aria-label="Adicionar rápido"
                  className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-full text-white shadow-md flex items-center justify-center active:scale-90 transition"
                  style={{ backgroundColor: corPrimaria }}
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                </button>
              </div>
            </div>
          ))
        )}
      </main>

      {/* Barra Inferior Flutuante (Sacola ou Comanda) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 p-3 max-w-2xl mx-auto">
        {qtdTotalSacola > 0 ? (
          <button
            onClick={() => setAbaAberta("sacola")}
            className="w-full text-white rounded-2xl p-4 shadow-xl flex items-center justify-between font-bold transition active:scale-[0.99]"
            style={{ backgroundColor: corPrimaria }}
          >
            <div className="flex items-center gap-2.5">
              <span className="bg-black/20 px-2.5 py-0.5 rounded-lg text-sm font-black">{qtdTotalSacola}</span>
              <span>Ver Sacola</span>
            </div>
            <span className="text-base font-black">R$ {totalSacola.toFixed(2).replace(".", ",")}</span>
          </button>
        ) : pedidosMesa.length > 0 ? (
          <div className="flex gap-2">
            <button
              onClick={() => setAbaAberta("comanda")}
              className="flex-1 bg-neutral-900 text-white rounded-2xl py-3.5 px-4 shadow-lg flex items-center justify-between text-sm font-bold"
            >
              <span className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-amber-400" /> Minha Comanda
              </span>
              <span>R$ {totalComanda.toFixed(2).replace(".", ",")}</span>
            </button>
            <button
              onClick={pedirConta}
              className="bg-emerald-600 text-white rounded-2xl px-4 py-3.5 shadow-lg text-xs font-extrabold flex items-center gap-1.5"
            >
              <BellRing className="w-4 h-4" /> Fechar Conta
            </button>
          </div>
        ) : null}
      </div>

      {/* Modal de Detalhes do Prato */}
      {itemModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
            <div className="relative h-56 bg-neutral-100">
              {itemModal.imagem_url ? (
                <img src={itemModal.imagem_url} alt={itemModal.nome} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-neutral-300">
                  <UtensilsCrossed className="w-12 h-12" />
                </div>
              )}
              <button
                onClick={() => setItemModal(null)}
                className="absolute top-4 right-4 bg-white/90 p-2 rounded-full shadow text-neutral-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <h2 className="text-xl font-black text-neutral-900">{itemModal.nome}</h2>
                {itemModal.descricao && (
                  <p className="text-sm text-neutral-500 mt-1 leading-relaxed">{itemModal.descricao}</p>
                )}
                <p className="text-lg font-extrabold mt-2" style={{ color: corPrimaria }}>
                  R$ {Number(itemModal.preco).toFixed(2).replace(".", ",")}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 uppercase mb-1.5">
                  Alguma observação?
                </label>
                <textarea
                  rows={2}
                  value={obsModal}
                  onChange={(e) => setObsModal(e.target.value)}
                  placeholder="Ex: Tirar cebola, ponto da carne, gelo e limão..."
                  className="w-full border border-neutral-200 rounded-xl p-3 text-sm outline-none focus:border-neutral-400"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <div className="flex items-center border border-neutral-200 rounded-xl px-2 py-1.5 gap-3">
                  <button
                    onClick={() => setQtdModal(Math.max(1, qtdModal - 1))}
                    className="p-1 text-neutral-600"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="font-black text-base w-5 text-center">{qtdModal}</span>
                  <button
                    onClick={() => setQtdModal(qtdModal + 1)}
                    className="p-1 text-neutral-600"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={confirmarModal}
                  className="flex-1 text-white font-extrabold py-3.5 rounded-xl shadow-md flex items-center justify-between px-4"
                  style={{ backgroundColor: corPrimaria }}
                >
                  <span>Adicionar</span>
                  <span>R$ {(Number(itemModal.preco) * qtdModal).toFixed(2).replace(".", ",")}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Drawer da Sacola */}
      {abaAberta === "sacola" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[88vh] flex flex-col justify-between shadow-2xl">
            <div className="flex justify-between items-center border-b pb-3">
              <h2 className="text-lg font-black flex items-center gap-2">
                <ShoppingBag className="w-5 h-5" style={{ color: corPrimaria }} /> Sua Sacola
              </h2>
              <button onClick={() => setAbaAberta("nenhuma")} className="p-1.5 bg-neutral-100 rounded-full">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto py-4 space-y-3 flex-1">
              {sacola.map((el) => (
                <div key={el.uid} className="flex justify-between items-center bg-neutral-50 p-3 rounded-2xl border border-neutral-100">
                  <div className="pr-2">
                    <p className="font-bold text-sm text-neutral-900">{el.item.nome}</p>
                    {el.observacoes && <p className="text-xs text-amber-600 mt-0.5">Obs: {el.observacoes}</p>}
                    <p className="text-xs font-extrabold mt-1" style={{ color: corPrimaria }}>
                      R$ {(Number(el.item.preco) * el.quantidade).toFixed(2).replace(".", ",")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 bg-white border rounded-xl px-2 py-1">
                    <button onClick={() => alterarQtdSacola(el.uid, -1)} className="p-1 text-neutral-600">
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-black w-4 text-center">{el.quantidade}</span>
                    <button onClick={() => alterarQtdSacola(el.uid, 1)} className="p-1 text-neutral-600">
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="pt-2">
                <label className="block text-xs font-bold text-neutral-500 uppercase mb-1">
                  Observação geral do pedido (opcional)
                </label>
                <input
                  type="text"
                  value={obsGeral}
                  onChange={(e) => setObsGeral(e.target.value)}
                  placeholder="Ex: Trazer talheres extras, pratos juntos..."
                  className="w-full border border-neutral-200 rounded-xl p-3 text-sm outline-none"
                />
              </div>
            </div>

            <div className="border-t pt-4 space-y-3">
              <div className="flex justify-between font-black text-lg">
                <span>Total do Pedido</span>
                <span>R$ {totalSacola.toFixed(2).replace(".", ",")}</span>
              </div>
              <button
                onClick={enviarPedido}
                disabled={enviando}
                className="w-full text-white font-black py-4 rounded-2xl shadow-lg text-base"
                style={{ backgroundColor: corPrimaria }}
              >
                {enviando ? "Enviando para cozinha..." : "Confirmar e Enviar Pedido"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer da Comanda Aberta */}
      {abaAberta === "comanda" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[88vh] flex flex-col justify-between shadow-2xl">
            <div className="flex justify-between items-center border-b pb-3">
              <h2 className="text-lg font-black flex items-center gap-2">
                <Receipt className="w-5 h-5" style={{ color: corPrimaria }} /> Comanda • Mesa {mesa.numero}
              </h2>
              <button onClick={() => setAbaAberta("nenhuma")} className="p-1.5 bg-neutral-100 rounded-full">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto py-4 space-y-3 flex-1">
              {pedidosMesa.length === 0 ? (
                <p className="text-center text-neutral-400 text-sm py-10">Você ainda não enviou nenhum pedido.</p>
              ) : (
                pedidosMesa.map((ped, idx) => (
                  <div key={ped.id} className="bg-neutral-50 border border-neutral-200/80 rounded-2xl p-3.5">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs font-black text-neutral-700">Pedido #{pedidosMesa.length - idx}</span>
                      <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1">
                        {ped.status === "pronto" ? <CheckCircle2 className="w-3 h-3 text-emerald-600" /> : <ChefHat className="w-3 h-3" />}
                        {ped.status.replace("_", " ")}
                      </span>
                    </div>
                    <ul className="space-y-1 text-xs text-neutral-600">
                      {ped.itens_pedido?.map((ip: any) => (
                        <li key={ip.id} className="flex justify-between">
                          <span>{ip.quantidade}x {ip.itens_cardapio?.nome}</span>
                          <span className="font-semibold">R$ {(ip.quantidade * Number(ip.preco_unitario)).toFixed(2).replace(".", ",")}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>

            {pedidosMesa.length > 0 && (
              <div className="border-t pt-4 space-y-3">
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