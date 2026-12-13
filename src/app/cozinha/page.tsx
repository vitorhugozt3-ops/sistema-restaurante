"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import ProtegerRota from "@/components/ProtegerRota";
import { Volume2, VolumeX, Clock, CheckCircle2, Flame, XCircle, ChefHat } from "lucide-react";

export default function PainelCozinha() {
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [somAtivo, setSomAtivo] = useState(true);
  const [carregando, setCarregando] = useState(true);
  const pedidosAnterioresRef = useRef<Set<string>>(new Set());

  const tocarAlertaSonoro = () => {
    if (!somAtivo) return;
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContext();
      const notas = [587.33, 880, 1174.66];
      notas.forEach((freq, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + index * 0.14);
        gain.gain.setValueAtTime(0.001, ctx.currentTime + index * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + index * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + index * 0.14 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + index * 0.14);
        osc.stop(ctx.currentTime + index * 0.14 + 0.36);
      });
    } catch (e) {
      console.error("Áudio bloqueado pelo navegador:", e);
    }
  };

  const carregarPedidos = async (notificarNovo = false) => {
    const { data, error } = await supabase
      .from("pedidos")
    .select("*, mesas(numero), itens_pedido(id, quantidade, observacoes, adicionais_json, itens_cardapio(nome))")
      .not("status", "in", '("pronto","entregue","pago","cancelado")')
      .order("criado_em", { ascending: true });

    if (error) {
      console.error("Erro ao buscar pedidos da cozinha:", error);
    }

    if (!error && data) {
      if (notificarNovo) {
        const temPedidoNovo = data.some((p) => !pedidosAnterioresRef.current.has(p.id));
        if (temPedidoNovo) tocarAlertaSonoro();
      }
      pedidosAnterioresRef.current = new Set(data.map((p) => p.id));
      setPedidos(data);
    }
    setCarregando(false);
  };

  useEffect(() => {
    carregarPedidos(false);
    const channel = supabase
      .channel("cozinha-kds-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "pedidos" }, () => carregarPedidos(true))
      .on("postgres_changes", { event: "*", schema: "public", table: "itens_pedido" }, () => carregarPedidos(false))
      .subscribe();

    const intervalo = setInterval(() => {
      carregarPedidos(true);
    }, 5000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(intervalo);
    };
  }, [somAtivo]);

  const atualizarStatus = async (pedidoId: string, novoStatus: string) => {
    await supabase.from("pedidos").update({ status: novoStatus }).eq("id", pedidoId);
    carregarPedidos(false);
  };

  const cancelarPedido = async (pedidoId: string, numeroMesa: number) => {
    if (!window.confirm(`Cancelar o pedido da Mesa ${numeroMesa}?`)) return;
    await supabase.from("pedidos").update({ status: "cancelado" }).eq("id", pedidoId);
    carregarPedidos(false);
  };

  const tempoDecorrido = (criadoEm: string) => {
    const min = Math.floor((Date.now() - new Date(criadoEm).getTime()) / 60000);
    return min < 1 ? "Agora" : `${min} min`;
  };
  return (
    <ProtegerRota rolesPermitidas={["cozinha", "admin"]}>
      <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6">
        <header className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-4 border-b border-slate-800 pb-5 mb-6">
          <div className="flex items-center gap-3">
            <span className="bg-orange-600 p-3 rounded-xl inline-flex">
              <ChefHat className="w-7 h-7 text-white" />
            </span>
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-white">KDS Cozinha</h1>
              <p className="text-slate-400 text-sm">{pedidos.length} pedido(s) na fila</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                const proximo = !somAtivo;
                setSomAtivo(proximo);
                if (proximo) tocarAlertaSonoro();
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm border ${
                somAtivo
                  ? "bg-emerald-600/20 text-emerald-400 border-emerald-500/40"
                  : "bg-slate-800 text-slate-400 border-slate-700"
              }`}
            >
              {somAtivo ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              {somAtivo ? "Som Ativo" : "Som Mudo"}
            </button>
            <Link href="/" className="bg-slate-800 hover:bg-slate-700 border border-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold">
              ← Início
            </Link>
          </div>
        </header>

        <main className="max-w-7xl mx-auto">
          {carregando ? (
            <p className="text-center py-20 text-slate-400 animate-pulse">Carregando fila...</p>
          ) : pedidos.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-16 text-center max-w-lg mx-auto mt-12">
              <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
              <h2 className="text-xl font-bold text-white mb-2">Cozinha em dia!</h2>
              <p className="text-slate-400 text-sm">Nenhum pedido pendente no momento.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {pedidos.map((pedido) => {
                const isNovo = pedido.status !== "em_preparo";
                const numeroMesa = pedido.mesas?.numero ?? "?";

                return (
                  <div
                    key={pedido.id}
                    className={`rounded-2xl border-2 flex flex-col justify-between overflow-hidden bg-slate-900 ${
                      isNovo ? "border-amber-500" : "border-blue-500"
                    }`}
                  >
                    <div>
                      <div
                        className={`px-4 py-3 flex justify-between items-center ${
                          isNovo ? "bg-amber-500 text-slate-950" : "bg-blue-600 text-white"
                        }`}
                      >
                        <span className="text-xl font-black">MESA {numeroMesa}</span>
                        <span className="flex items-center gap-1 text-xs font-extrabold uppercase bg-black/20 px-2.5 py-1 rounded-full">
                          <Clock className="w-3.5 h-3.5" />
                          {tempoDecorrido(pedido.criado_em)}
                        </span>
                      </div>

                      <div className="px-4 pt-3 flex justify-between items-center">
                        <span
                          className={`text-xs font-extrabold uppercase px-2.5 py-0.5 rounded ${
                            isNovo ? "bg-amber-500/20 text-amber-400" : "bg-blue-500/20 text-blue-400"
                          }`}
                        >
                          {isNovo ? "● Novo Pedido" : "🔥 Em Preparo"}
                        </span>
                        <button
                          onClick={() => cancelarPedido(pedido.id, numeroMesa)}
                          className="text-slate-500 hover:text-red-400 p-1"
                        >
                          <XCircle className="w-5 h-5" />
                        </button>
                      </div>

                      <ul className="p-4 space-y-3">
                        {pedido.itens_pedido?.map((item: any) => (
                          <li key={item.id} className="border-b border-slate-800 pb-2.5 last:border-none">
                            <p className="flex items-start gap-2.5">
                              <span className="bg-slate-800 text-white font-black text-sm px-2.5 py-0.5 rounded">
                                {item.quantidade}x
                              </span>
                              <span className="font-bold text-base text-slate-100">
                                {item.itens_cardapio?.nome}
                              </span>
                            </p>
 {item.adicionais_json && (
                              <p className="mt-1 text-xs font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 rounded px-2 py-1">
                                + {JSON.parse(item.adicionais_json).map((a: any) => a.nome).join(", ")}
                              </p>
                            )}

                            {item.observacoes && (
                              <p className="mt-1.5 text-xs font-semibold text-amber-300 bg-amber-950/50 border border-amber-500/30 rounded px-2 py-1">
                                Obs: {item.observacoes}
                              </p>
                            )}</li>
                        ))}
                      </ul>

                      {pedido.observacoes_gerais && (
                        <p className="mx-4 mb-4 p-2.5 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200">
                          <strong>Nota da mesa:</strong> {pedido.observacoes_gerais}
                        </p>
                      )}
                    </div>

                    <div className="p-4 pt-0">
                      <button
                        onClick={() => atualizarStatus(pedido.id, isNovo ? "em_preparo" : "pronto")}
                        className={`w-full font-black py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer ${
                          isNovo
                            ? "bg-amber-500 hover:bg-amber-400 text-slate-950"
                            : "bg-emerald-600 hover:bg-emerald-500 text-white"
                        }`}
                      >
                        {isNovo ? <Flame className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
                        {isNovo ? "Iniciar Preparo" : "Marcar como Pronto"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </ProtegerRota>
  );
}