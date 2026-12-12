"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { QrCode, SmartphoneNfc, Lock, UtensilsCrossed, ShieldCheck, LayoutDashboard } from "lucide-react";

export default function PaginaInicial() {
  const [config, setConfig] = useState<any>(null);
  const [logado, setLogado] = useState(false);

  useEffect(() => {
    async function carregarDados() {
      const { data } = await supabase.from("configuracoes").select("*").limit(1).single();
      if (data) setConfig(data);

      const { data: { session } } = await supabase.auth.getSession();
      if (session) setLogado(true);
    }
    carregarDados();
  }, []);

  const corPrimaria = config?.cor_primaria || "#ea580c";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-6 relative overflow-hidden">
      <div
        className="absolute -top-40 left-1/2 -translate-x-1/2 w-[500px] h-[500px] rounded-full blur-[140px] opacity-20 pointer-events-none"
        style={{ backgroundColor: corPrimaria }}
      />

      <header className="max-w-4xl w-full mx-auto flex justify-between items-center z-10 pt-2">
        <div className="flex items-center gap-2.5">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg"
            style={{ backgroundColor: corPrimaria }}
          >
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <span className="font-black text-lg tracking-tight text-white">
            {config?.nome_restaurante || "MesaSmart"}
          </span>
        </div>

        <Link
          href={logado ? "/admin" : "/login"}
          className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl transition"
        >
          {logado ? (
            <>
              <LayoutDashboard className="w-3.5 h-3.5" style={{ color: corPrimaria }} />
              Painel
            </>
          ) : (
            <>
              <Lock className="w-3.5 h-3.5" style={{ color: corPrimaria }} />
              Área Restrita
            </>
          )}
        </Link>
      </header>

      <main className="max-w-lg w-full mx-auto text-center space-y-6 z-10 my-auto py-12">
        <div className="inline-flex items-center gap-2 bg-slate-900 border border-slate-800 px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-300">
          <SmartphoneNfc className="w-4 h-4" style={{ color: corPrimaria }} />
          Atendimento Digital na Mesa
        </div>

        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white leading-tight">
          {config?.nome_restaurante || "Bem-vindo ao nosso restaurante"}
        </h1>

        <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
          {config?.slogan ||
            "Faça seus pedidos diretamente pelo celular sem precisar esperar, acompanhe o preparo em tempo real e peça a conta com um toque."}
        </p>

        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 text-left space-y-4 shadow-xl">
          <div className="flex items-start gap-4">
            <div
              className="p-3 rounded-2xl shrink-0 text-white"
              style={{ backgroundColor: corPrimaria }}
            >
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bold text-white text-base">Está sentado em uma mesa?</h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Aponte a câmera do seu celular para o <strong>QR Code</strong> ou encoste o aparelho na tag <strong>NFC</strong> da plaqueta sobre a sua mesa para abrir o cardápio.
              </p>
            </div>
          </div>
        </div>

        <div className="pt-2">
          <Link
            href={logado ? "/admin" : "/login"}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 text-white font-extrabold text-sm px-8 py-4 rounded-2xl shadow-lg transition hover:opacity-95"
            style={{ backgroundColor: corPrimaria }}
          >
            {logado ? <LayoutDashboard className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            {logado ? "Ir para o Painel Gerencial" : "Entrar como Equipe / Gestão"}
          </Link>
        </div>
      </main>

      <footer className="max-w-4xl w-full mx-auto text-center text-xs text-slate-600 pb-2 z-10">
        Sistema de Autoatendimento & Gestão de Salão
      </footer>
    </div>
  );
}