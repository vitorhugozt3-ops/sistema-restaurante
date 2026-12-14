"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Users, UserPlus, Trash2, Shield, ChefHat, Utensils, CreditCard } from "lucide-react";

export default function GerenciarEquipe() {
  const [equipe, setEquipe] = useState<any[]>([]);
  const [meuId, setMeuId] = useState<string>("");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [role, setRole] = useState("garcom");
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);

  const carregarEquipe = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.user) {
      setMeuId(sessionData.session.user.id);
    }

    const { data } = await supabase
      .from("perfis_usuarios")
      .select("*")
      .order("nome", { ascending: true });

    if (data) setEquipe(data);
  };

  useEffect(() => {
    carregarEquipe();
  }, []);

  const criarFuncionario = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensagem(null);
    setCarregando(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      const res = await fetch("/api/equipe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ nome, email, senha, role }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao cadastrar.");

      setMensagem({ tipo: "ok", texto: "Acesso criado com sucesso!" });
      setNome("");
      setEmail("");
      setSenha("");
      setRole("garcom");
      carregarEquipe();
    } catch (err: any) {
      setMensagem({ tipo: "erro", texto: err.message });
    } finally {
      setCarregando(false);
    }
  };

  const removerFuncionario = async (id: string, nomeFunc: string) => {
    if (!confirm(`Remover o acesso de ${nomeFunc}?`)) return;

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;

    const res = await fetch("/api/equipe", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id }),
    });

    if (res.ok) carregarEquipe();
  };

  const badgeCargo = (cargo: string) => {
    switch (cargo) {
      case "admin":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30">
            <Shield className="w-3.5 h-3.5" /> Administrador
          </span>
        );
      case "cozinha":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-orange-500/15 text-orange-400 border border-orange-500/30">
            <ChefHat className="w-3.5 h-3.5" /> Cozinha (KDS)
          </span>
        );
      case "caixa":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CreditCard className="w-3.5 h-3.5" /> Caixa
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30">
            <Utensils className="w-3.5 h-3.5" /> Garçom
          </span>
        );
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Formulário de Novo Acesso */}
      <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-6">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-lg text-white">Novo Acesso</h2>
            <p className="text-xs text-zinc-400">Crie logins individuais por setor</p>
          </div>
        </div>

        <form onSubmit={criarFuncionario} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-400 uppercase mb-1.5">
              Nome do Colaborador / Setor
            </label>
            <input
              type="text"
              required
              placeholder="Ex: João (Garçom) ou Cozinha 01"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:border-[#D4AF37] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-400 uppercase mb-1.5">
              E-mail de Login
            </label>
            <input
              type="email"
              required
              placeholder="cozinha@restaurante.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:border-[#D4AF37] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-400 uppercase mb-1.5">
              Senha (mínimo 6 dígitos)
            </label>
            <input
              type="password"
              required
              minLength={6}
              placeholder="••••••"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:border-[#D4AF37] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-400 uppercase mb-1.5">
              Cargo / Tela de Redirecionamento
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:border-[#D4AF37] outline-none"
            >
              <option value="garcom">Garçom (Atendimento de Mesas)</option>
              <option value="cozinha">Cozinha (Monitor KDS)</option>
              <option value="caixa">Caixa (Fechamento de Contas)</option>
              <option value="admin">Administrador (Acesso Total)</option>
            </select>
          </div>

          {mensagem && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold ${
                mensagem.tipo === "ok"
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                  : "bg-red-500/10 text-red-400 border border-red-500/30"
              }`}
            >
              {mensagem.texto}
            </div>
          )}

          <button
            type="submit"
            disabled={carregando}
            className="w-full py-3 rounded-xl bg-[#D4AF37] hover:bg-[#c5a028] text-black font-bold text-sm transition cursor-pointer disabled:opacity-50"
          >
            {carregando ? "Criando acesso..." : "Cadastrar Colaborador"}
          </button>
        </form>
      </div>

      {/* Lista de Equipe Ativa */}
      <div className="lg:col-span-2 bg-zinc-900/90 border border-zinc-800 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center text-[#D4AF37]">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg text-white">Equipe Cadastrada</h2>
              <p className="text-xs text-zinc-400">
                Ao fazer login, cada colaborador vai direto para a tela do seu cargo
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-zinc-800 text-zinc-300">
            {equipe.length} usuários
          </span>
        </div>

        <div className="space-y-3">
          {equipe.map((membro) => (
            <div
              key={membro.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-zinc-950/80 border border-zinc-800/80"
            >
              <div>
                <p className="font-bold text-white text-sm">{membro.nome}</p>
                <p className="text-xs text-zinc-500 mt-0.5">ID: {membro.id.slice(0, 8)}...</p>
              </div>

              <div className="flex items-center gap-3">
                {badgeCargo(membro.role)}

                {membro.id !== meuId && (
                  <button
                    onClick={() => removerFuncionario(membro.id, membro.nome)}
                    title="Remover acesso"
                    className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}