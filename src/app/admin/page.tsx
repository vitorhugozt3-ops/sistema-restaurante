"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import ProtegerRota from "@/components/ProtegerRota";
import { QRCodeSVG } from "qrcode.react";

export default function PainelAdmin() {
  const [aba, setAba] = useState<"cardapio" | "mesas" | "identidade">("cardapio");
  const [categorias, setCategorias] = useState<any[]>([]);
  const [itens, setItens] = useState<any[]>([]);
  const [adicionais, setAdicionais] = useState<any[]>([]);
  const [mesas, setMesas] = useState<any[]>([]);
  const [faturamento, setFaturamento] = useState(0);
  const [origemUrl, setOrigemUrl] = useState("");

  // Formulário novo item
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");
  const [imagemUrl, setImagemUrl] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [tempoPreparo, setTempoPreparo] = useState("20");
  const [destaque, setDestaque] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  // Novo adicional por prato
  const [itemAdicionalAtivo, setItemAdicionalAtivo] = useState<string | null>(null);
  const [nomeAdicional, setNomeAdicional] = useState("");
  const [precoAdicional, setPrecoAdicional] = useState("");

  // Identidade Visual & Informações
  const [configId, setConfigId] = useState("");
  const [nomeRestaurante, setNomeRestaurante] = useState("");
  const [slogan, setSlogan] = useState("");
  const [corPrimaria, setCorPrimaria] = useState("#ea580c");
  const [capaUrl, setCapaUrl] = useState("");
  const [instagram, setInstagram] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [telefone, setTelefone] = useState("");
  const [endereco, setEndereco] = useState("");
  const [wifiNome, setWifiNome] = useState("");
  const [wifiSenha, setWifiSenha] = useState("");
  const [linkAvaliacao, setLinkAvaliacao] = useState("");
  const [salvandoConfig, setSalvandoConfig] = useState(false);

  const carregarTudo = async () => {
    const { data: catData } = await supabase.from("categorias").select("*").order("ordem");
    if (catData) {
      setCategorias(catData);
      if (catData.length > 0 && !categoriaId) setCategoriaId(catData[0].id);
    }

    const { data: itensData } = await supabase.from("itens_cardapio").select("*, categorias(nome)").order("nome");
    if (itensData) setItens(itensData);

    const { data: adicsData } = await supabase.from("adicionais").select("*").order("nome");
    if (adicsData) setAdicionais(adicsData);

    const { data: mesasData } = await supabase.from("mesas").select("*").order("numero");
    if (mesasData) setMesas(mesasData);

    const { data: pagos } = await supabase.from("pedidos").select("total").eq("status", "pago");
    if (pagos) {
      const soma = pagos.reduce((acc, p) => acc + Number(p.total), 0);
      setFaturamento(soma);
    }

    const { data: cfg } = await supabase.from("configuracoes").select("*").limit(1).single();
    if (cfg) {
      setConfigId(cfg.id);
      setNomeRestaurante(cfg.nome_restaurante || "");
      setSlogan(cfg.slogan || "Sabor artesanal preparado na hora para você");
      setCorPrimaria(cfg.cor_primaria || "#ea580c");
      setCapaUrl(cfg.capa_url || cfg.banner_url || "");
      setInstagram(cfg.instagram || "");
      setWhatsapp(cfg.whatsapp || "");
      setTelefone(cfg.telefone || "");
      setEndereco(cfg.endereco || "");
      setWifiNome(cfg.wifi_nome || "");
      setWifiSenha(cfg.wifi_senha || "");
      setLinkAvaliacao(cfg.link_avaliacao || "");
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") setOrigemUrl(window.location.origin);
    carregarTudo();
  }, []);

  const uploadImagem = async (arquivo: File, destino: "prato" | "capa") => {
    setEnviandoFoto(true);
    const extensao = arquivo.name.split(".").pop();
    const nomeArquivo = `${destino}-${Date.now()}.${extensao}`;

    const { error } = await supabase.storage.from("cardapio").upload(nomeArquivo, arquivo);
    if (error) {
      alert("Erro ao enviar imagem. Verifique o bucket 'cardapio'.");
      setEnviandoFoto(false);
      return;
    }

    const { data } = supabase.storage.from("cardapio").getPublicUrl(nomeArquivo);
    if (destino === "prato") {
      setImagemUrl(data.publicUrl);
    } else {
      setCapaUrl(data.publicUrl);
    }
    setEnviandoFoto(false);
  };

  const gerarDescricaoProfissional = () => {
    if (!nome.trim()) {
      alert("Digite primeiro o nome do prato para gerar a descrição!");
      return;
    }
    const n = nome.toLowerCase();
    if (n.includes("picanha") || n.includes("carne") || n.includes("filé") || n.includes("chapa")) {
      setDescricao(`Corte nobre de ${nome} grelhado no ponto perfeito, suculento por dentro e selado por fora. Acompanha guarnições frescas selecionadas pelo chef.`);
    } else if (n.includes("burger") || n.includes("hamburguer") || n.includes("x-")) {
      setDescricao(`${nome} artesanal preparado com blend especial de carnes selecionadas, queijo derretido, ingredientes frescos e molho exclusivo da casa no pão brioche.`);
    } else if (n.includes("pizza")) {
      setDescricao(`${nome} com massa de fermentação natural assada em alta temperatura, borda crocante, molho de tomates selecionados e cobertura generosa.`);
    } else if (n.includes("suco") || n.includes("refrigerante") || n.includes("coca") || n.includes("cerveja") || n.includes("drink")) {
      setDescricao(`${nome} servido estupidamente gelado, ideal para refrescar e harmonizar perfeitamente com a sua refeição.`);
    } else {
      setDescricao(`${nome} preparado na hora com ingredientes frescos e tempero exclusivo da casa, garantindo sabor marcante e apresentação impecável.`);
    }
  };

  const cadastrarProduto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome || !preco || !categoriaId) return;

    await supabase.from("itens_cardapio").insert({
      nome,
      descricao,
      preco: parseFloat(preco.replace(",", ".")),
      imagem_url: imagemUrl || null,
      categoria_id: categoriaId,
      tempo_preparo_minutos: parseInt(tempoPreparo) || 15,
      destaque,
      disponivel: true,
    });

    setNome("");
    setDescricao("");
    setPreco("");
    setImagemUrl("");
    setDestaque(false);
    carregarTudo();
    alert("Prato adicionado ao cardápio com sucesso!");
  };

  const alternarDisponibilidade = async (id: string, atual: boolean) => {
    await supabase.from("itens_cardapio").update({ disponivel: !atual }).eq("id", id);
    carregarTudo();
  };

  const alternarDestaque = async (id: string, atual: boolean) => {
    await supabase.from("itens_cardapio").update({ destaque: !atual }).eq("id", id);
    carregarTudo();
  };

  const adicionarExtraPrato = async (itemId: string) => {
    if (!nomeAdicional.trim() || !precoAdicional) return;
    await supabase.from("adicionais").insert({
      item_id: itemId,
      nome: nomeAdicional.trim(),
      preco: parseFloat(precoAdicional.replace(",", ".")),
    });
    setNomeAdicional("");
    setPrecoAdicional("");
    carregarTudo();
  };

  const removerExtraPrato = async (adicId: string) => {
    await supabase.from("adicionais").delete().eq("id", adicId);
    carregarTudo();
  };

  const salvarIdentidade = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoConfig(true);
    await supabase
      .from("configuracoes")
      .update({
        nome_restaurante: nomeRestaurante,
        slogan,
        cor_primaria: corPrimaria,
        capa_url: capaUrl || null,
        banner_url: capaUrl || null,
        instagram: instagram.trim() || null,
        whatsapp: whatsapp.trim() || null,
        telefone: telefone.trim() || null,
        endereco: endereco.trim() || null,
        wifi_nome: wifiNome.trim() || null,
        wifi_senha: wifiSenha.trim() || null,
        link_avaliacao: linkAvaliacao.trim() || null,
      })
      .eq("id", configId);
    setSalvandoConfig(false);
    alert("Configurações e marca atualizadas com sucesso!");
  };
  return (
    <ProtegerRota rolesPermitidas={["admin"]}>
      <div className="min-h-screen bg-slate-100 text-slate-800 p-6">
        <div className="max-w-6xl mx-auto flex flex-wrap justify-between items-center gap-4 mb-6 print:hidden">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900">⚙️ Painel Gerencial</h1>
            <p className="text-slate-500 text-sm">Gestão profissional do cardápio, marca, Wi-Fi e QR Codes</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/cozinha" className="bg-orange-600 hover:bg-orange-700 text-white px-3.5 py-2.5 rounded-xl text-xs font-bold shadow-sm transition">
              👨‍🍳 Cozinha
            </Link>
            <Link href="/garcom" className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2.5 rounded-xl text-xs font-bold shadow-sm transition">
              🤵 Garçom
            </Link>
            <Link href="/caixa" className="bg-slate-800 hover:bg-slate-900 text-white px-3.5 py-2.5 rounded-xl text-xs font-bold shadow-sm transition">
              💰 Caixa
            </Link>
            <div className="bg-emerald-600 text-white px-4 py-2 rounded-2xl shadow-sm">
              <span className="text-[10px] uppercase tracking-wider block opacity-85">Faturamento</span>
              <span className="text-base font-extrabold">R$ {faturamento.toFixed(2)}</span>
            </div>
            <Link href="/" className="bg-white border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-bold shadow-sm hover:bg-slate-50">
              ← Início
            </Link>
          </div>
        </div>

        <div className="max-w-6xl mx-auto flex flex-wrap gap-3 mb-6 print:hidden">
          <button
            onClick={() => setAba("cardapio")}
            className={`px-5 py-2.5 rounded-xl font-bold text-sm transition ${
              aba === "cardapio" ? "bg-slate-900 text-white shadow" : "bg-white text-slate-700 border"
            }`}
          >
            🍽️ Cardápio & Adicionais ({itens.length})
          </button>
          <button
            onClick={() => setAba("identidade")}
            className={`px-5 py-2.5 rounded-xl font-bold text-sm transition ${
              aba === "identidade" ? "bg-slate-900 text-white shadow" : "bg-white text-slate-700 border"
            }`}
          >
            🎨 Marca, Wi-Fi & Contato
          </button>
          <button
            onClick={() => setAba("mesas")}
            className={`px-5 py-2.5 rounded-xl font-bold text-sm transition ${
              aba === "mesas" ? "bg-slate-900 text-white shadow" : "bg-white text-slate-700 border"
            }`}
          >
            📱 QR Codes das Mesas ({mesas.length})
          </button>
        </div>

        {aba === "cardapio" && (
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={cadastrarProduto} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4 h-fit">
              <h2 className="text-lg font-extrabold border-b pb-3 text-slate-900">➕ Novo Produto</h2>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Categoria</label>
                <select
                  value={categoriaId}
                  onChange={(e) => setCategoriaId(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2.5 mt-1 text-sm bg-slate-50"
                >
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>{c.nome}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Nome do Prato / Bebida</label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Picanha na Chapa"
                  className="w-full border border-slate-300 rounded-xl p-2.5 mt-1 text-sm"
                />
              </div>

              <div>
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-slate-600 uppercase">Descrição Apetitosa</label>
                  <button
                    type="button"
                    onClick={gerarDescricaoProfissional}
                    className="text-[11px] bg-purple-100 hover:bg-purple-200 text-purple-800 px-2.5 py-1 rounded-lg font-bold transition"
                  >
                    ✨ Gerar Descrição
                  </button>
                </div>
                <textarea
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Clique em 'Gerar Descrição' ou escreva..."
                  className="w-full border border-slate-300 rounded-xl p-2.5 mt-1.5 text-sm"
                  rows={3}
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase block mb-1">Foto do Prato</label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-4 cursor-pointer hover:bg-slate-50 transition">
                  {imagemUrl ? (
                    <img src={imagemUrl} alt="Preview" className="w-full h-32 object-cover rounded-lg" />
                  ) : (
                    <span className="text-xs font-bold text-slate-500">
                      {enviandoFoto ? "⏳ Enviando foto..." : "📸 Clique para escolher foto"}
                    </span>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) uploadImagem(e.target.files[0], "prato");
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 uppercase">Preço (R$)</label>
                  <input
                    type="text"
                    required
                    value={preco}
                    onChange={(e) => setPreco(e.target.value)}
                    placeholder="59,90"
                    className="w-full border border-slate-300 rounded-xl p-2.5 mt-1 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 uppercase">Preparo (min)</label>
                  <input
                    type="number"
                    value={tempoPreparo}
                    onChange={(e) => setTempoPreparo(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl p-2.5 mt-1 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm font-bold text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={destaque}
                  onChange={(e) => setDestaque(e.target.checked)}
                  className="rounded w-4 h-4"
                />
                ⭐ Marcar como Destaque da Casa
              </label>

              <button
                type="submit"
                disabled={enviandoFoto}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3.5 rounded-xl font-bold shadow transition"
              >
                Salvar no Cardápio
              </button>
            </form>

          <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
              <h2 className="text-lg font-extrabold border-b pb-3 text-slate-900">Itens no Cardápio</h2>
              {itens.map((item) => {
                const extrasItem = adicionais.filter((a) => a.item_id === item.id);
                const abertoExtra = itemAdicionalAtivo === item.id;

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border space-y-3 ${
                      item.disponivel ? "bg-white border-slate-200" : "bg-slate-100 opacity-70"
                    }`}
                  >
                    <div className="flex flex-wrap justify-between items-center gap-4">
                      <div className="flex items-center gap-4">
                        {item.imagem_url ? (
                          <img src={item.imagem_url} alt={item.nome} className="w-16 h-16 rounded-xl object-cover border shrink-0" />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center text-xl shrink-0">🍽️</div>
                        )}
                        <div>
                          <span className="text-[11px] font-bold uppercase text-orange-600">{item.categorias?.nome}</span>
                          <h3 className="font-bold text-slate-900 text-base">{item.nome}</h3>
                          <p className="text-sm font-extrabold text-emerald-700">R$ {Number(item.preco).toFixed(2)}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => alternarDestaque(item.id, item.destaque)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                            item.destaque ? "bg-amber-100 border-amber-300 text-amber-800" : "bg-slate-50 text-slate-500"
                          }`}
                        >
                          {item.destaque ? "⭐ Destaque" : "☆ Destacar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setItemAdicionalAtivo(abertoExtra ? null : item.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200"
                        >
                          + Adicionais ({extrasItem.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => alternarDisponibilidade(item.id, item.disponivel)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                            item.disponivel ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                          }`}
                        >
                          {item.disponivel ? "✅ Ativo" : "⏸️ Pausado"}
                        </button>
                      </div>
                    </div>
                    {abertoExtra && (
                      <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                        <p className="text-xs font-extrabold uppercase text-slate-600">Adicionais deste prato</p>
                        <div className="flex flex-wrap gap-2">
                          {extrasItem.map((ex) => (
                            <span key={ex.id} className="inline-flex items-center gap-1.5 bg-white border px-2.5 py-1 rounded-lg text-xs font-semibold">
                              {ex.nome} (+R$ {Number(ex.preco).toFixed(2)})
                              <button type="button" onClick={() => removerExtraPrato(ex.id)} className="text-red-500 hover:text-red-700 font-bold ml-1">
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={nomeAdicional}
                            onChange={(e) => setNomeAdicional(e.target.value)}
                            placeholder="Ex: Borda Recheada"
                            className="flex-1 border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                          />
                          <input
                            type="text"
                            value={precoAdicional}
                            onChange={(e) => setPrecoAdicional(e.target.value)}
                            placeholder="Preço (10,00)"
                            className="w-28 border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => adicionarExtraPrato(item.id)}
                            className="bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                          >
                            Adicionar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {aba === "identidade" && (
          <form onSubmit={salvarIdentidade} className="max-w-3xl mx-auto bg-white p-8 rounded-2xl shadow-sm border space-y-5">
            <h2 className="text-xl font-extrabold border-b pb-3">🎨 Marca, Wi-Fi e Informações do Restaurante</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Nome do Restaurante</label>
                <input
                  type="text"
                  required
                  value={nomeRestaurante}
                  onChange={(e) => setNomeRestaurante(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-3 mt-1 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Slogan / Frase de Boas-Vindas</label>
                <input
                  type="text"
                  value={slogan}
                  onChange={(e) => setSlogan(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-3 mt-1 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Rede Wi-Fi (Clientes)</label>
                <input
                  type="text"
                  value={wifiNome}
                  onChange={(e) => setWifiNome(e.target.value)}
                  placeholder="Ex: Restaurante-WiFi"
                  className="w-full border border-slate-300 rounded-xl p-3 mt-1 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Senha do Wi-Fi</label>
                <input
                  type="text"
                  value={wifiSenha}
                  onChange={(e) => setWifiSenha(e.target.value)}
                  placeholder="Ex: sabor2026"
                  className="w-full border border-slate-300 rounded-xl p-3 mt-1 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Instagram (@usuario)</label>
                <input
                  type="text"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="@seurestaurante"
                  className="w-full border border-slate-300 rounded-xl p-3 mt-1 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">WhatsApp (com DDD)</label>
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="5565999999999"
                  className="w-full border border-slate-300 rounded-xl p-3 mt-1 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Endereço Completo</label>
                <input
                  type="text"
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  placeholder="Av. Principal, 123 - Centro"
                  className="w-full border border-slate-300 rounded-xl p-3 mt-1 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Link Avaliação Google</label>
                <input
                  type="text"
                  value={linkAvaliacao}
                  onChange={(e) => setLinkAvaliacao(e.target.value)}
                  placeholder="https://g.page/r/..."
                  className="w-full border border-slate-300 rounded-xl p-3 mt-1 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase block mb-1">Cor Principal do App</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={corPrimaria}
                  onChange={(e) => setCorPrimaria(e.target.value)}
                  className="w-16 h-12 rounded-xl cursor-pointer border"
                />
                <span className="text-sm font-mono font-bold text-slate-600">{corPrimaria}</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase block mb-1">Banner / Foto de Capa do Topo</label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-2xl p-5 cursor-pointer hover:bg-slate-50 transition">
                {capaUrl ? (
                  <img src={capaUrl} alt="Capa" className="w-full h-36 object-cover rounded-xl" />
                ) : (
                  <span className="text-xs font-bold text-slate-500">
                    {enviandoFoto ? "⏳ Enviando banner..." : "🖼️ Clique para subir uma imagem de capa"}
                  </span>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) uploadImagem(e.target.files[0], "capa");
                  }}
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={salvandoConfig || enviandoFoto}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3.5 rounded-xl font-bold shadow transition"
            >
              {salvandoConfig ? "Salvando..." : "Salvar Todas as Configurações"}
            </button>
          </form>
        )}

        {aba === "mesas" && (
          <div className="max-w-6xl mx-auto bg-white p-6 rounded-2xl shadow-sm border print:border-none print:shadow-none">
            <div className="flex flex-wrap justify-between items-center gap-4 mb-6 print:hidden">
              <div>
                <h2 className="text-lg font-extrabold">Placas de QR Code das Mesas</h2>
                <p className="text-xs text-slate-500">Clique no QR Code para testar ou imprima para colocar nas mesas</p>
              </div>
              <button
                onClick={() => window.print()}
                className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow"
              >
                🖨️ Imprimir / Salvar PDF
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
              {mesas.map((mesa) => {
                const linkMesa = `${origemUrl}/m/${mesa.codigo_unico}`;
                return (
                  <div
                    key={mesa.id}
                    className="p-4 border-2 border-dashed border-slate-300 rounded-2xl bg-white flex flex-col items-center text-center gap-2 break-inside-avoid"
                  >
                    <span className="text-xs font-bold uppercase tracking-wider text-orange-600">Cardápio Digital</span>
                    <span className="font-extrabold text-2xl text-slate-900">MESA {mesa.numero}</span>
                    {origemUrl && (
                      <a
                        href={linkMesa}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 bg-white rounded-lg hover:scale-105 transition cursor-pointer"
                      >
                        <QRCodeSVG value={linkMesa} size={150} />
                      </a>
                    )}
                    <p className="text-[11px] text-slate-500 font-medium">Aponte a câmera ou encoste o celular</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </ProtegerRota>
  );
}