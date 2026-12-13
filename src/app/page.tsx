"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { QrCode, Lock, Sparkles, Utensils } from "lucide-react";

export default function Home() {
  const [config, setConfig] = useState<any>(null);
  const [logado, setLogado] = useState(false);

  useEffect(() => {
    supabase
      .from("configuracoes")
      .select("*")
      .limit(1)
      .single()
      .then(({ data }) => {
        if (data) setConfig(data);
      });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setLogado(!!session);
    });
  }, []);

  const banner = config?.capa_url || config?.banner_url;

  return (
    <div className="min-h-screen bg-[#090807] text-[#F5F0E6] flex flex-col justify-between relative overflow-hidden">
      {/* Fundo Gastronômico Sutil */}
      {banner ? (
        <img
          src={banner}
          alt="Ambiente"
          className="absolute inset-0 w-full h-full object-cover opacity-20 scale-105 pointer-events-none"
        />
      ) : (
        <div
          className="absolute inset-0 opacity-30 pointer-events-none"
          style={{
            background:
              "radial-gradient(circle at 50% 15%, rgba(197, 160, 89, 0.22), transparent 65%)",
          }}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-[#090807]/80 via-[#090807]/90 to-[#090807] pointer-events-none" />

      {/* Cabeçalho Minimalista */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-6 py-6 flex justify-between items-center border-b border-[#C5A059]/15">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full border border-[#C5A059]/50 bg-[#12100E] flex items-center justify-center text-[#D4AF37]">
            <Utensils className="w-4 h-4" />
          </div>
          <div>
            <span className="font-serif text-lg tracking-wider uppercase text-[#F5F0E6] block leading-none">
              {config?.nome_restaurante || "Alta Gastronomia"}
            </span>
            <span className="text-[10px] tracking-[0.25em] uppercase text-[#C5A059]">
              Restaurante & Lounge
            </span>
          </div>
        </div>

        <Link
          href={logado ? "/admin" : "/login"}
          className="border border-[#C5A059]/35 hover:border-[#D4AF37] bg-[#12100E]/80 backdrop-blur-md text-[#E5D3B3] px-4 py-2 rounded-full text-xs font-medium tracking-wider uppercase flex items-center gap-2 transition"
        >
          <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
          {logado ? "Painel" : "Acesso Equipe"}
        </Link>
      </header>

      {/* Conteúdo Central Editorial */}
      <main className="relative z-10 max-w-xl mx-auto px-6 text-center space-y-7 my-auto py-12">
        <div className="inline-flex items-center gap-2 border border-[#C5A059]/30 bg-[#12100E]/90 px-4 py-1.5 rounded-full text-[11px] tracking-[0.2em] uppercase text-[#D4AF37]">
          <Sparkles className="w-3.5 h-3.5" /> Experiência Digital na Mesa
        </div>

        <div className="space-y-3">
          <h1 className="font-serif text-4xl sm:text-6xl font-normal tracking-tight text-[#F5F0E6] leading-[1.1]">
            {config?.nome_restaurante || "Sabores que Fazem História"}
          </h1>
          <div className="flex items-center justify-center gap-3 py-1">
            <span className="h-[1px] w-12 bg-gradient-to-r from-transparent to-[#C5A059]" />
            <span className="w-1.5 h-1.5 rotate-45 border border-[#D4AF37]" />
            <span className="h-[1px] w-12 bg-gradient-to-l from-transparent to-[#C5A059]" />
          </div>
          <p className="text-sm sm:text-base text-[#A89F91] max-w-md mx-auto leading-relaxed font-light">
            {config?.slogan ||
              "Ingredientes selecionados, preparo artesanal e atendimento exclusivo diretamente da sua mesa."}
          </p>
        </div>

        {/* Cartão de Instrução QR / NFC */}
        <div className="bg-[#12100E]/90 border border-[#C5A059]/25 rounded-2xl p-6 text-left flex items-center gap-4 shadow-2xl">
          <div className="w-12 h-12 rounded-xl border border-[#C5A059]/40 bg-[#1A1612] flex items-center justify-center text-[#D4AF37] shrink-0">
            <QrCode className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-serif text-base text-[#F5F0E6]">
              Está acomodado em uma mesa?
            </h2>
            <p className="text-xs text-[#A89F91] mt-1 leading-relaxed">
              Aponte a câmera do seu celular para o <strong className="text-[#E5D3B3]">QR Code</strong> ou encoste o aparelho na tag <strong className="text-[#E5D3B3]">NFC</strong> sobre a mesa para abrir o cardápio.
            </p>
          </div>
        </div>

        <div className="pt-2">
          <Link
            href={logado ? "/admin" : "/login"}
            className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#C5A059] to-[#D4AF37] hover:brightness-110 text-[#090807] font-bold text-xs uppercase tracking-[0.18em] px-8 py-4 rounded-full shadow-lg shadow-[#C5A059]/15 transition"
          >
            {logado ? "Acessar Gestão do Restaurante" : "Entrar como Equipe / Gestão"}
          </Link>
        </div>
      </main>

      {/* Rodapé Discreto */}
      <footer className="relative z-10 text-center py-5 border-t border-[#C5A059]/10 text-[11px] tracking-widest uppercase text-[#6E665C]">
        Cardápio Digital Exclusivo • Atendimento Inteligente
      </footer>
    </div>
  );
}