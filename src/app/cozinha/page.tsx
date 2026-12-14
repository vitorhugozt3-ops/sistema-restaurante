"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import ProtegerRota from "@/components/ProtegerRota";
import {
  Volume2,
  VolumeX,
  ChefHat,
  Clock,
  Flame,
  CheckCircle2,
  ArrowLeft,
  UtensilsCrossed,
} from "lucide-react";

export default function PainelCozinha() {
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [somAtivo, setSomAtivo] = useState(true);
 const [agora, setAgora] = useState(0);
  const pedidosIdsRef = useRef<Set<string>>(new Set());
  const [categorias, setCategorias] = useState<any[]>([]);
  const [setorAtivo, setSetorAtivo] = useState<string>("todos");

  const tocarCampainha = () => {
    if (!somAtivo) return;
    try {
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch (e) {}
  };

  const carregarPedidos = async (tocarAlerta = false) => {
    const [resPedidos, resCats] = await Promise.all([
      supabase
        .from("pedidos")
        .select(
          "*, mesas(numero), itens_pedido(id, quantidade, observacoes, adicionais_json, itens_cardapio(nome, categoria_id, categorias(nome)))"
        )
        .in("status", ["novo", "em_preparo", "pronto"])
        .order("criado_em", { ascending: true }),
      supabase.from("categorias").select("*").order("ordem"),
    ]);

    if (resCats.data) setCategorias(resCats.data);

    if (resPedidos.data) {
      const lista = resPedidos.data;
      if (tocarAlerta) {
        const temNovo = lista.some(
          (p: any) => p.status === "novo" && !pedidosIdsRef.current.has(p.id)
        );
        if (temNovo) tocarCampainha();
      }
      pedidosIdsRef.current = new Set(lista.map((p: any) => p.id));
      setPedidos(lista);
    }
  };

useEffect(() => {
    setAgora(Date.now());
    carregarPedidos(false);

    const channel = supabase
      .channel("cozinha-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pedidos" },
        () => carregarPedidos(true)
      )
      .subscribe();

    const timer = setInterval(() => setAgora(Date.now()), 30000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(timer);
    };
  }, [somAtivo]);

  const mudarStatus = async (id: string, novoStatus: string) => {
    await supabase.from("pedidos").update({ status: novoStatus }).eq("id", id);
    carregarPedidos(false);
  }
 const calcularMinutos = (criadoEm: string) => {
    if (!agora) return 1;
    const diff = Math.max(
      1,
      Math.floor((agora - new Date(criadoEm).getTime()) / 60000)
    );
    return diff;
  };

  // Filtra os itens do pedido caso um setor específico esteja selecionado
  const filtrarItensPorSetor = (itens: any[]) => {
    if (!itens) return [];
    if (setorAtivo === "todos") return itens;
    return itens.filter(
      (item) => item.itens_cardapio?.categoria_id === setorAtivo
    );
  };

  // Exibe apenas pedidos que tenham pelo menos 1 item do setor selecionado
  const pedidosFiltrados = pedidos.filter(
    (p) => filtrarItensPorSetor(p.itens_pedido).length > 0
  );

  const novos = pedidosFiltrados.filter((p) => p.status === "novo");
  const emPreparo = pedidosFiltrados.filter((p) => p.status === "em_preparo");
  const prontos = pedidosFiltrados.filter((p) => p.status === "pronto");

  const renderCardComanda = (
    pedido: any,
    corBorda: string,
    badgeTexto: string
  ) => {
    const itensVisiveis = filtrarItensPorSetor(pedido.itens_pedido);
    const minutos = calcularMinutos(pedido.criado_em);

    return (
      <div
        key={pedido.id}
        className={`bg-zinc-900/90 border ${corBorda} rounded-2xl p-4 shadow-lg flex flex-col justify-between gap-4`}
      >
        <div>
          {/* Cabeçalho da Comanda */}
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Mesa
              </span>
              <h3 className="text-2xl font-black text-white">
                #{pedido.mesas?.numero || "?"}
              </h3>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-zinc-800 text-zinc-200">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                {minutos} min
              </span>
              <p className="text-[11px] text-zinc-500 mt-1">{badgeTexto}</p>
            </div>
          </div>

          {/* Lista de Itens */}
          <div className="space-y-3">
            {itensVisiveis.map((item: any) => (
              <div
                key={item.id}
                className="bg-zinc-950/70 rounded-xl p-3 border border-zinc-800/80"
              >
                <div className="flex items-start gap-2.5">
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-400 font-black text-sm">
                    {item.quantidade}x
                  </span>
                  <div className="flex-1">
                    <span className="font-bold text-zinc-100 leading-snug block">
                      {item.itens_cardapio?.nome}
                    </span>
                    {item.itens_cardapio?.categorias?.nome && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
                        {item.itens_cardapio.categorias.nome}
                      </span>
                    )}
                    {item.adicionais_json && item.adicionais_json.length > 0 && (
                      <p className="text-xs text-zinc-400 mt-1">
                        +{" "}
                        {item.adicionais_json
                          .map((a: any) => a.nome)
                          .join(", ")}
                      </p>
                    )}
                    {item.observacoes && (
                      <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2 py-1 mt-1.5">
                        Obs: {item.observacoes}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {pedido.observacoes_gerais && (
            <div className="mt-3 p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              <strong>Nota do pedido:</strong> {pedido.observacoes_gerais}
            </div>
          )}
        </div>

        {/* Botões de Ação por Status */}
        <div className="pt-2">
          {pedido.status === "novo" && (
            <button
              onClick={() => mudarStatus(pedido.id, "em_preparo")}
              className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Flame className="w-4 h-4" />
              Iniciar Preparo
            </button>
          )}

          {pedido.status === "em_preparo" && (
            <button
              onClick={() => mudarStatus(pedido.id, "pronto")}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Marcar como Pronto
            </button>
          )}

          {pedido.status === "pronto" && (
            <button
              onClick={() => mudarStatus(pedido.id, "entregue")}
              className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-emerald-400 border border-emerald-500/30 font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <UtensilsCrossed className="w-4 h-4" />
              Confirmar Entrega
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <ProtegerRota rolesPermitidas={["admin", "cozinha"]}>
      <div className="min-h-screen bg-[#090807] text-zinc-100 p-4 md:p-6">
        {/* Header */}
        <header className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <ChefHat className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-white">
                Monitor da Cozinha (KDS)
              </h1>
              <p className="text-xs text-zinc-400">
                Pedidos em tempo real • Separação por praça/setor
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSomAtivo(!somAtivo)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-2 transition cursor-pointer ${
                somAtivo
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                  : "bg-zinc-900 border-zinc-800 text-zinc-400"
              }`}
            >
   {somAtivo ? (
                <>
                  <Volume2 className="w-4 h-4" /> Som Ativo
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4" /> Mudo
                </>
              )}
            </button>

            <Link
              href="/admin"
              className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Painel
            </Link>
          </div>
        </header>

        {/* Filtro de Separação por Setor */}
        <div className="max-w-7xl mx-auto flex items-center gap-2 overflow-x-auto pb-4 mb-2">
          <span className="text-xs font-bold text-zinc-500 uppercase mr-1">
            Setor:
          </span>

          <button
            onClick={() => setSetorAtivo("todos")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              setorAtivo === "todos"
                ? "bg-orange-600 text-white"
                : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
            }`}
          >
            Todos os Pedidos
          </button>

          {categorias.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSetorAtivo(cat.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                setorAtivo === cat.id
                  ? "bg-orange-600 text-white"
                  : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
              }`}
            >
              {cat.nome}
            </button>
          ))}
        </div>

        {/* Colunas Kanban */}
        <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Coluna 1: Novos */}
          <section className="bg-zinc-950/60 border border-zinc-800/80 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-amber-400 flex items-center gap-2">
                <Clock className="w-5 h-5" /> Novos Pedidos
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                {novos.length}
              </span>
            </div>

            <div className="space-y-4">
              {novos.length === 0 ? (
                <p className="text-sm text-zinc-500 text-center py-10">
                  Nenhum pedido novo no momento.
                </p>
              ) : (
                novos.map((p) =>
                  renderCardComanda(
                    p,
                    "border-amber-500/40",
                    "Aguardando início"
                  )
                )
              )}
            </div>
          </section>

          {/* Coluna 2: Em Preparo */}
          <section className="bg-zinc-950/60 border border-zinc-800/80 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-orange-400 flex items-center gap-2">
                <Flame className="w-5 h-5" /> Em Preparo
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-500/10 text-orange-400 border border-orange-500/20">
                {emPreparo.length}
              </span>
            </div>

            <div className="space-y-4">
              {emPreparo.length === 0 ? (
                <p className="text-sm text-zinc-500 text-center py-10">
                  Nenhum prato em preparo.
                </p>
              ) : (
                emPreparo.map((p) =>
                  renderCardComanda(p, "border-orange-500/40", "Na chapa / forno")
                )
              )}
            </div>
          </section>

          {/* Coluna 3: Prontos */}
          <section className="bg-zinc-950/60 border border-zinc-800/80 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" /> Prontos para Servir
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {prontos.length}
              </span>
            </div>

            <div className="space-y-4">
              {prontos.length === 0 ? (
                <p className="text-sm text-zinc-500 text-center py-10">
                  Nenhum pedido aguardando garçom.
                </p>
              ) : (
                prontos.map((p) =>
                  renderCardComanda(
                    p,
                    "border-emerald-500/40",
                    "Aguardando garçom"
                  )
                )
              )}
            </div>
          </section>
        </main>
      </div>
    </ProtegerRota>
  );
}