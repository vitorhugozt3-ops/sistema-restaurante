"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface ProtegerRotaProps {
  children: React.ReactNode;
  rolesPermitidas: string[];
}

export default function ProtegerRota({ children, rolesPermitidas }: ProtegerRotaProps) {
  const router = useRouter();
  const [autorizado, setAutorizado] = useState(false);

  useEffect(() => {
    async function verificarAcesso() {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        router.push("/login");
        return;
      }

      const { data: perfil } = await supabase
        .from("usuarios")
        .select("role, ativo")
        .eq("id", session.user.id)
        .single();

      if (!perfil || !perfil.ativo) {
        await supabase.auth.signOut();
        router.push("/login");
        return;
      }

      if (perfil.role === "admin" || rolesPermitidas.includes(perfil.role)) {
        setAutorizado(true);
      } else {
        alert("Você não tem permissão para acessar este setor.");
        router.push(`/${perfil.role}`);
      }
    }

    verificarAcesso();
  }, [router, rolesPermitidas]);

  if (!autorizado) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 text-gray-600 font-semibold">
        Verificando credenciais de acesso...
      </div>
    );
  }

  return <>{children}</>;
}