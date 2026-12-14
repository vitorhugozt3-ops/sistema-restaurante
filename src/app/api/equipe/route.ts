import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function POST(req: Request) {
  try {
    if (!supabaseServiceKey) {
      return NextResponse.json(
        { error: "SUPABASE_SERVICE_ROLE_KEY não configurada no servidor." },
        { status: 500 }
      );
    }

    const authHeader = req.headers.get("Authorization");
    const token = authHeader?.replace("Bearer ", "");
    if (!token) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const supabaseUser = createClient(supabaseUrl, supabaseAnonKey);
    const { data: userData, error: userErr } = await supabaseUser.auth.getUser(token);
    if (userErr || !userData.user) {
      return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const { data: perfilSolicitante } = await supabaseAdmin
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

    const { nome, email, senha, role } = await req.json();

    if (!nome || !email || !senha || !role) {
      return NextResponse.json(
        { error: "Preencha nome, e-mail, senha e cargo." },
        { status: 400 }
      );
    }

    const { data: novoUser, error: createErr } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password: senha,
        email_confirm: true,
      });

    if (createErr || !novoUser.user) {
      return NextResponse.json(
        { error: createErr?.message || "Erro ao criar login." },
        { status: 400 }
      );
    }

    const { error: perfilErr } = await supabaseAdmin
      .from("perfis_usuarios")
      .upsert({
        id: novoUser.user.id,
        nome,
        role,
      });

    if (perfilErr) {
      await supabaseAdmin.auth.admin.deleteUser(novoUser.user.id);
      return NextResponse.json(
        { error: "Erro ao salvar perfil do funcionário." },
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

    const supabaseUser = createClient(supabaseUrl, supabaseAnonKey);
    const { data: userData } = await supabaseUser.auth.getUser(token);
    if (!userData.user) {
      return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const { data: perfilSolicitante } = await supabaseAdmin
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

    await supabaseAdmin.from("perfis_usuarios").delete().eq("id", id);
    await supabaseAdmin.auth.admin.deleteUser(id);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Erro ao excluir." },
      { status: 500 }
    );
  }
}