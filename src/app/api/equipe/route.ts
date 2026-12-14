import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    const token = authHeader?.replace("Bearer ", "");
    if (!token) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    // 1. Cliente autenticado com o token do Admin logado
    const supabaseAutenticado = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    });

    const { data: userData, error: userErr } = await supabaseAutenticado.auth.getUser(token);
    if (userErr || !userData.user) {
      return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
    }

    // 2. Confirma se o usuário logado é admin na tabela perfis_usuarios
    const { data: perfilSolicitante } = await supabaseAutenticado
      .from("perfis_usuarios")
      .select("role")
      .eq("id", userData.user.id)
      .single();

    if (perfilSolicitante?.role !== "admin") {
      return NextResponse.json(
        { error: "Apenas administradores podem gerenciar a equipe." },
        { status: 403 }
      );
    }

    // 3. Cria o novo funcionário via signUp isolado (sem deslogar o admin)
    const { nome, email, senha, role } = await req.json();

    if (!nome || !email || !senha || !role) {
      return NextResponse.json(
        { error: "Preencha nome, e-mail, senha e cargo." },
        { status: 400 }
      );
    }

    const supabaseSignup = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
    });

    const { data: novoUser, error: signUpErr } = await supabaseSignup.auth.signUp({
      email,
      password: senha,
      options: {
        data: { nome, role },
      },
    });

    if (signUpErr || !novoUser.user) {
      return NextResponse.json(
        { error: signUpErr?.message || "Erro ao criar login." },
        { status: 400 }
      );
    }

    // 4. Salva o cargo na tabela perfis_usuarios usando a permissão do admin
    const { error: perfilErr } = await supabaseAutenticado
      .from("perfis_usuarios")
      .upsert({
        id: novoUser.user.id,
        nome,
        role,
      });

    if (perfilErr) {
      return NextResponse.json(
        { error: "Login criado, mas erro ao salvar cargo: " + perfilErr.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Erro interno." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    const token = authHeader?.replace("Bearer ", "");
    if (!token) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const supabaseAutenticado = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    });

    const { data: userData } = await supabaseAutenticado.auth.getUser(token);
    if (!userData.user) {
      return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
    }

    const { data: perfilSolicitante } = await supabaseAutenticado
      .from("perfis_usuarios")
      .select("role")
      .eq("id", userData.user.id)
      .single();

    if (perfilSolicitante?.role !== "admin") {
      return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
    }

    const { id } = await req.json();
    if (id === userData.user.id) {
      return NextResponse.json(
        { error: "Você não pode excluir seu próprio usuário." },
        { status: 400 }
      );
    }

    await supabaseAutenticado.from("perfis_usuarios").delete().eq("id", id);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Erro ao excluir." },
      { status: 500 }
    );
  }
}