"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import ProtegerRota from "@/components/ProtegerRota";
import { Volume2, VolumeX, ChefHat, Clock, Flame, CheckCircle2, ArrowLeft, Play, Check } from "lucide-react";

export default function PainelCozinha() {
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [somAtivo, setSomAtivo] = useState(true);
  const [agora, setAgora] = useState(0);
  const pedidosIdsRef = useRef<Set<string>>(new Set());

  const tocarCampainha = () => {
    if (!somAtivo) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch (e) {}
  };

  const carregarPedidos = async (tocarAlerta = false) => {
    const { data } = await supabase
      .from("pedidos")
      .select("*, mesas(numero), itens_pedido(id, quantidade, observacoes, adicionais_json, itens_cardapio(nome))")
      .in("status", ["novo", "em_preparo", "pronto"])
      .order("criado_em", { ascending: true });

    if (data) {
      if (tocarAlerta) {
        const temNovo = data.some((p) => p.status === "novo" && !pedidosIdsRef.current.has(p.id));
        if (temNovo) tocarCampainha();
      }
      pedidosIdsRef.current = new Set(data.map((p) => p.id));
      setPedidos(data);
    }
  };

  useEffect(() => {
    setAgora(Date.now());
    carregarPedidos(false);
    const timer = setInterval(() => setAgora(Date.now()), 15000);

    const desbloquearAudioIOS = () => {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        if (ctx.state === "suspended") ctx.resume();
      } catch (e) {}
      window.removeEventListener("touchstart", desbloquearAudioIOS);
      window.removeEventListener("click", desbloquearAudioIOS);
    };

    window.addEventListener("touchstart", desbloquearAudioIOS);
    window.addEventListener("click", desbloquearAudioIOS);

    const channel = supabase
      .channel("kds-cozinha-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "pedidos" }, () => carregarPedidos(true))
      .subscribe();

    return () => {
      clearInterval(timer);
      supabase.removeChannel(channel);
      window.removeEventListener("touchstart", desbloquearAudioIOS);
      window.removeEventListener("click", desbloquearAudioIOS);
    };
  }, [somAtivo]);

  const mudarStatus = async (id: string, novoStatus: string) => {
    await supabase.from("pedidos").update({ status: novoStatus }).eq("id", id);
    carregarPedidos(false);
  };

  const calcularMinutos = (criadoEm: string) => {
    const diff = Math.max(1, Math.floor((agora - new Date(criadoEm).getTime()) / 60000));
    return diff;
  };

  const novos = pedidos.filter((p) => p.status === "novo");
  const emPreparo = pedidos.filter((p) => p.status === "em_preparo");
  const prontos = pedidos.filter((p) => p.status === "pronto");
  const renderCardComanda = (pedido: any, corHeader: string, badgeTexto: string) => {
    const minutos = calcularMinutos(pedido.criado_em);
    const urgente = minutos >= 20 && pedido.status !== "pronto";

    return (
      <div
        key={pedido.id}
        className={`bg-[#18181b] rounded-2xl border overflow-hidden shadow-xl flex flex-col justify-between transition ${
          urgente ? "border-red-500/70" : "border-zinc-800"
        }`}
      >
        <div>
          {/* Cabeçalho colorido estilo KDS */}
          <div className={`px-4 py-2.5 flex justify-between items-center text-white font-black ${corHeader}`}>
            <div className="flex items-center gap-2">
              <span className="text-base">Mesa {String(pedido.mesas?.numero || "?").padStart(2, "0")}</span>
              {urgente && (
                <span className="bg-black/35 text-[10px] uppercase px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Flame className="w-3 h-3 text-amber-300" /> Urgente
                </span>
              )}
            </div>
            <span className="text-xs font-extrabold bg-black/25 px-2.5 py-0.5 rounded-lg flex items-center gap-1">
              <Clock className="w-3 h-3" /> {minutos}m
            </span>
          </div>

          {/* Lista de Itens */}
          <ul className="p-4 space-y-2.5">
            {pedido.itens_pedido?.map((item: any) => (
              <li key={item.id} className="border-b border-zinc-800/80 pb-2 last:border-none last:pb-0">
                <div className="flex items-start gap-2 text-sm">
                  <span className="font-black text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md text-xs">
                    {item.quantidade}x
                  </span>
                  <span className="font-bold text-zinc-100 leading-snug">{item.itens_cardapio?.nome}</span>
                </div>

                {item.adicionais_json && (
                  <p className="mt-1.5 text-xs font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 rounded-lg px-2.5 py-1">
                    + {JSON.parse(item.adicionais_json).map((a: any) => a.nome).join(", ")}
                  </p>
                )}

                {item.observacoes && (
                  <p className="mt-1.5 text-xs font-semibold text-amber-300 bg-amber-950/50 border border-amber-500/30 rounded-lg px-2.5 py-1">
                    Obs: {item.observacoes}
                  </p>
                )}
              </li>
            ))}
          </ul>

          {pedido.observacoes_gerais && (
            <div className="mx-4 mb-3 p-2.5 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200 font-semibold">
              ⚠️ {pedido.observacoes_gerais}
            </div>
          )}
        </div>

        {/* Botão de Ação */}
        <div className="p-3 bg-zinc-900/80 border-t border-zinc-800/90">
          {pedido.status === "novo" && (
            <button
              onClick={() => mudarStatus(pedido.id, "em_preparo")}
              className="w-full bg-orange-600 hover:bg-orange-500 text-white font-extrabold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition"
            >
              <Play className="w-3.5 h-3.5 fill-white" /> Iniciar Preparo
            </button>
          )}
          {pedido.status === "em_preparo" && (
            <button
              onClick={() => mudarStatus(pedido.id, "pronto")}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition"
            >
              <CheckCircle2 className="w-4 h-4" /> Marcar como Pronto
            </button>
          )}
          {pedido.status === "pronto" && (
            <button
              onClick={() => mudarStatus(pedido.id, "entregue")}
              className="w-full bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition"
            >
              <Check className="w-3.5 h-3.5" /> Confirmar Entrega
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <ProtegerRota rolesPermitidas={["admin", "cozinha"]}>
      <div className="min-h-screen bg-[#09090b] text-zinc-100 p-4 sm:p-6">
        {/* Topbar KDS */}
        <header className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-4 pb-5 mb-6 border-b border-zinc-800/90">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-orange-600 flex items-center justify-center text-white shadow-lg shadow-orange-600/20">
              <ChefHat className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black tracking-tight text-white">KDS • Cozinha</h1>
                <span className="bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full">
                  Ao Vivo
                </span>
              </div>
              <p className="text-xs text-zinc-400">Monitor de produção em tempo real</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                setSomAtivo(!somAtivo);
                if (!somAtivo) tocarCampainha();
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 border transition ${
                somAtivo
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-zinc-900 border-zinc-800 text-zinc-400"
              }`}
            >
              {somAtivo ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              {somAtivo ? "Som Ativo" : "Som Mudo"}
            </button>

            <Link
              href="/admin"
              className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Painel
            </Link>
          </div>
        </header>

        {/* Grid 3 Colunas Kanban */}
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Coluna 1: Pendentes */}
          <section className="bg-[#111114] border border-zinc-800/80 rounded-3xl p-4 space-y-4">
            <div className="flex justify-between items-center px-1">
              <h2 className="font-black text-base text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse" />
                Pendentes
              </h2>
              <span className="bg-orange-500/20 text-orange-300 text-xs font-black px-2.5 py-0.5 rounded-full">
                {novos.length}
              </span>
            </div>
            <div className="space-y-3">
              {novos.length === 0 ? (
                <p className="text-center text-zinc-600 text-xs py-12">Nenhum pedido aguardando</p>
              ) : (
                novos.map((p) => renderCardComanda(p, "bg-gradient-to-r from-orange-600 to-red-600", "Novo"))
              )}
            </div>
          </section>

          {/* Coluna 2: Em Preparação */}
          <section className="bg-[#111114] border border-zinc-800/80 rounded-3xl p-4 space-y-4">
            <div className="flex justify-between items-center px-1">
              <h2 className="font-black text-base text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                Em Preparação
              </h2>
              <span className="bg-sky-500/20 text-sky-300 text-xs font-black px-2.5 py-0.5 rounded-full">
                {emPreparo.length}
              </span>
            </div>
            <div className="space-y-3">
              {emPreparo.length === 0 ? (
                <p className="text-center text-zinc-600 text-xs py-12">Nenhum prato no fogo</p>
              ) : (
                emPreparo.map((p) => renderCardComanda(p, "bg-gradient-to-r from-sky-600 to-blue-700", "Preparando"))
              )}
            </div>
          </section>

          {/* Coluna 3: Prontos */}
          <section className="bg-[#111114] border border-zinc-800/80 rounded-3xl p-4 space-y-4">
            <div className="flex justify-between items-center px-1">
              <h2 className="font-black text-base text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Prontos
              </h2>
              <span className="bg-emerald-500/20 text-emerald-300 text-xs font-black px-2.5 py-0.5 rounded-full">
                {prontos.length}
              </span>
            </div>
            <div className="space-y-3">
              {prontos.length === 0 ? (
                <p className="text-center text-zinc-600 text-xs py-12">Nenhum prato aguardando retirada</p>
              ) : (
                prontos.map((p) => renderCardComanda(p, "bg-gradient-to-r from-emerald-600 to-teal-700", "Pronto"))
              )}
            </div>
          </section>
        </div>
      </div>
    </ProtegerRota>
  );
}