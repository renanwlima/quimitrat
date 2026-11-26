import React, { useEffect, useState } from 'react';
import { Check, Copy, Mail, MapPin, Phone, Send, Sparkles } from 'lucide-react';
import { PRODUCT_LINES } from '../data/quimitratData';

const PROCESS_STEPS = [
  {
    num: '01',
    title: 'Descreva aplicação e volume',
    desc: 'Informe se é tratamento de água, ETE, ar/biogás ou processo, junto com a quantidade estimada (a partir de 25 kg).',
  },
  {
    num: '02',
    title: 'Validação técnica & cotação ágil',
    desc: 'Confirmamos a malha ideal e devolvemos o orçamento com prazo de entrega e documentação do lote.',
  },
  {
    num: '03',
    title: 'Despacho fracionado com laudo',
    desc: 'Embarque rápido em sacos de 25 kg ou Big Bags acompanhados de Boletim Técnico e FISPQ.',
  },
];

export default function ContactSection({ prefilledQuote }) {
  const [formData, setFormData] = useState({
    name: '',
    company: '',
    whatsapp: '',
    email: '',
    line: PRODUCT_LINES[0].name,
    volume: '25 kg a 150 kg',
    notes: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!prefilledQuote) return;
    setFormData((prev) => ({
      ...prev,
      line: prefilledQuote.line || prev.line,
      volume: prefilledQuote.volume || prev.volume,
      notes: prefilledQuote.notes || prev.notes,
    }));
    setSubmitted(false);
  }, [prefilledQuote]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim() || (!formData.whatsapp.trim() && !formData.email.trim())) {
      setError('Preencha seu nome e pelo menos um contato (WhatsApp ou E-mail).');
      return;
    }
    setError('');
    setSubmitted(true);
  };

  const summaryText = [
    '*Solicitação de Cotação — Quimitrat*',
    `Nome: ${formData.name}`,
    formData.company ? `Empresa: ${formData.company}` : null,
    formData.whatsapp ? `WhatsApp: ${formData.whatsapp}` : null,
    formData.email ? `E-mail: ${formData.email}` : null,
    `Linha: ${formData.line}`,
    `Volume estimado: ${formData.volume}`,
    formData.notes ? `Detalhes: ${formData.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section id="contato" className="section-light section-pad">
      <div className="container">
        <div style={{ marginBottom: '36px' }}>
          <span className="eyebrow eyebrow-light">Cotação Ágil & Suporte Direto</span>
          <h2 className="section-title" style={{ color: 'var(--text-light-primary)' }}>
            Solicite um Orçamento Sob Medida
          </h2>
          <p className="section-subtitle-light">
            Atendimento comercial sem burocracia de usina: você pede exatamente a quantidade que sua operação precisa.
          </p>
        </div>

        {/* 3-Step Strip */}
        <div className="qm-process-strip">
          {PROCESS_STEPS.map((step) => (
            <div key={step.num} className="qm-process-step">
              <div className="qm-step-num">{step.num}</div>
              <div>
                <h3
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1rem',
                    fontWeight: 700,
                    color: 'var(--text-light-primary)',
                    marginBottom: '4px',
                  }}
                >
                  {step.title}
                </h3>
                <p style={{ fontSize: '0.86rem', color: 'var(--text-light-secondary)', lineHeight: 1.55 }}>
                  {step.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="qm-contact-grid">
          {/* Left Dark Info Panel */}
          <div className="qm-contact-info">
            <div>
              <span className="eyebrow eyebrow-dark">Canal Comercial Quimitrat</span>
              <h3
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.5rem',
                  fontWeight: 800,
                  color: '#FFFFFF',
                  lineHeight: 1.25,
                  marginBottom: '12px',
                }}
              >
                Precisa definir a malha ou fechar carga fracionada hoje?
              </h3>
              <p style={{ fontSize: '0.92rem', color: '#94A3B8', lineHeight: 1.65 }}>
                Nossa equipe auxilia desde a substituição de cargas em filtros pequenos até contratos recorrentes para
                pequenas e médias indústrias.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="qm-trust-icon">
                  <Phone size={17} />
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#94A3B8' }}>WhatsApp Comercial (exemplo)</div>
                  <strong style={{ color: '#F8FAFC', fontFamily: 'var(--font-mono)', fontSize: '0.92rem' }}>
                    (41) 99999-0000
                  </strong>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="qm-trust-icon">
                  <Mail size={17} />
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#94A3B8' }}>E-mail Comercial (exemplo)</div>
                  <strong style={{ color: '#F8FAFC', fontFamily: 'var(--font-mono)', fontSize: '0.92rem' }}>
                    comercial@quimitrat.com.br
                  </strong>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="qm-trust-icon">
                  <MapPin size={17} />
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#94A3B8' }}>Cobertura Logística</div>
                  <strong style={{ color: '#F8FAFC', fontSize: '0.92rem' }}>
                    Envio fracionado para todo o Brasil
                  </strong>
                </div>
              </div>
            </div>

            <div
              style={{
                padding: '14px 16px',
                borderRadius: '14px',
                background: 'rgba(0, 200, 150, 0.08)',
                border: '1px solid rgba(0, 200, 150, 0.25)',
                fontSize: '0.82rem',
                color: '#CBD5E1',
              }}
            >
              <strong style={{ color: '#5EEAD4' }}>Esboço editável:</strong> telefone, WhatsApp, e-mail e cidade serão
              conectados aos seus canais oficiais assim que aprovar o layout.
            </div>
          </div>

          {/* Right Form */}
          <div className="qm-contact-form">
            {submitted ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <div
                  style={{
                    width: '52px',
                    height: '52px',
                    borderRadius: '14px',
                    background: '#ECFDF7',
                    border: '1px solid rgba(5, 150, 105, 0.3)',
                    color: '#059669',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Check size={26} />
                </div>
                <div>
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.35rem',
                      fontWeight: 800,
                      color: 'var(--text-light-primary)',
                    }}
                  >
                    Solicitação Preparada com Sucesso!
                  </h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-light-secondary)', marginTop: '4px' }}>
                    Como esta página ainda é um esboço sem envio integrado ao WhatsApp/API, você já pode copiar o
                    resumo abaixo ou editar os dados:
                  </p>
                </div>

                <pre
                  style={{
                    background: '#F4F7F6',
                    border: '1px solid var(--border-light)',
                    borderRadius: '12px',
                    padding: '14px 16px',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.8rem',
                    color: '#0B1318',
                    whiteSpace: 'pre-wrap',
                    lineHeight: 1.55,
                  }}
                >
                  {summaryText}
                </pre>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                  <button type="button" className="btn-primary" onClick={handleCopySummary}>
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    <span>{copied ? 'Resumo Copiado!' : 'Copiar Resumo do Pedido'}</span>
                  </button>
                  <button type="button" className="btn-secondary-light" onClick={() => setSubmitted(false)}>
                    Editar Solicitação
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {prefilledQuote && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      background: '#ECFDF7',
                      border: '1px solid rgba(5, 150, 105, 0.28)',
                      color: '#065F46',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                    }}
                  >
                    <Sparkles size={15} color="#059669" />
                    <span>Especificação pré-carregada com sua seleção acima.</span>
                  </div>
                )}

                <div className="qm-form-grid">
                  <div className="qm-field">
                    <label htmlFor="qm-name">Seu Nome *</label>
                    <input
                      id="qm-name"
                      type="text"
                      placeholder="Ex: Carlos Andrade"
                      value={formData.name}
                      onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                    />
                  </div>
                  <div className="qm-field">
                    <label htmlFor="qm-company">Empresa / Indústria</label>
                    <input
                      id="qm-company"
                      type="text"
                      placeholder="Ex: Tratamento Água Sul Ltda"
                      value={formData.company}
                      onChange={(e) => setFormData((p) => ({ ...p, company: e.target.value }))}
                    />
                  </div>
                  <div className="qm-field">
                    <label htmlFor="qm-whats">WhatsApp *</label>
                    <input
                      id="qm-whats"
                      type="tel"
                      placeholder="(00) 90000-0000"
                      value={formData.whatsapp}
                      onChange={(e) => setFormData((p) => ({ ...p, whatsapp: e.target.value }))}
                    />
                  </div>
                  <div className="qm-field">
                    <label htmlFor="qm-email">E-mail Corporativo</label>
                    <input
                      id="qm-email"
                      type="email"
                      placeholder="compras@suaempresa.com.br"
                      value={formData.email}
                      onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                    />
                  </div>
                  <div className="qm-field">
                    <label htmlFor="qm-line">Linha de Carvão Ativado</label>
                    <select
                      id="qm-line"
                      value={formData.line}
                      onChange={(e) => setFormData((p) => ({ ...p, line: e.target.value }))}
                    >
                      {PRODUCT_LINES.map((item) => (
                        <option key={item.id} value={item.name}>
                          {item.name}
                        </option>
                      ))}
                      <option value="Ainda não sei — preciso de indicação técnica">
                        Ainda não sei — preciso de indicação técnica
                      </option>
                    </select>
                  </div>
                  <div className="qm-field">
                    <label htmlFor="qm-vol">Volume Estimado</label>
                    <select
                      id="qm-vol"
                      value={formData.volume}
                      onChange={(e) => setFormData((p) => ({ ...p, volume: e.target.value }))}
                    >
                      <option value="25 kg a 150 kg">25 kg a 150 kg (Sacos 25 kg)</option>
                      <option value="200 kg a 1.000 kg">200 kg a 1.000 kg (Palete / Big Bag)</option>
                      <option value="Acima de 1 tonelada / mês">Acima de 1 tonelada / mês</option>
                    </select>
                  </div>
                </div>

                <div className="qm-field">
                  <label htmlFor="qm-notes">Detalhes da Aplicação / Cidade de Entrega</label>
                  <textarea
                    id="qm-notes"
                    rows={3}
                    placeholder="Conte rapidamente onde o carvão será aplicado, granulometria desejada (se já souber) e sua cidade/UF..."
                    value={formData.notes}
                    onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))}
                  />
                </div>

                {error && (
                  <p style={{ fontSize: '0.84rem', color: '#DC2626', fontWeight: 600 }}>{error}</p>
                )}

                <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                  <Send size={16} />
                  <span>Gerar Solicitação de Orçamento</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
