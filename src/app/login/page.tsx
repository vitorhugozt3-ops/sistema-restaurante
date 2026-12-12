"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function TelaLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [entrando, setEntrando] = useState(false);

  const fazerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    setEntrando(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: senha,
    });

    if (error || !data.user) {
      setErro("E-mail ou senha inválidos.");
      setEntrando(false);
      return;
    }

    const { data: perfil } = await supabase
      .from("usuarios")
      .select("role, ativo")
      .eq("id", data.user.id)
      .single();

    if (!perfil || !perfil.ativo) {
      await supabase.auth.signOut();
      setErro("Usuário sem perfil ativo cadastrado no sistema.");
      setEntrando(false);
      return;
    }

    router.push(`/${perfil.role}`);
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">🔐 Acesso da Equipe</h1>
          <p className="text-sm text-gray-500 mt-1">Entre com seu e-mail e senha do setor</p>
        </div>

        {erro && (
          <div className="bg-red-50 border border-red-300 text-red-700 p-3 rounded-lg text-sm text-center font-medium">
            {erro}
          </div>
        )}

        <form onSubmit={fazerLogin} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-gray-600 uppercase">E-mail</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              className="w-full border rounded-xl p-3 mt-1 text-gray-800"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-600 uppercase">Senha</label>
            <input
              type="password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="••••••••"
              className="w-full border rounded-xl p-3 mt-1 text-gray-800"
            />
          </div>

          <button
            type="submit"
            disabled={entrando}
            className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-3.5 rounded-xl shadow transition"
          >
            {entrando ? "Entrando..." : "Entrar no Sistema"}
          </button>
        </form>

        <div className="text-center pt-2">
          <Link href="/" className="text-xs text-gray-400 hover:text-gray-600">
            ← Voltar para a tela inicial
          </Link>
        </div>
      </div>
    </div>
  );
}