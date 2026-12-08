import React, { useEffect, useState } from 'react';
import { 
  HelpCircle, 
  ChevronDown, 
  ChevronUp, 
  ShieldCheck, 
  Scale, 
  BadgePercent, 
  FileText, 
  MessageCircle, 
  ArrowRight,
  Mail,
  Sparkles
} from 'lucide-react';
import { APP_CONFIG } from '../../config/appConfig';
import { Link, useLocation } from 'react-router-dom';

interface FAQItem {
  id: string;
  category: 'protecao' | 'direitos' | 'pagamentos' | 'plataforma';
  question: string;
  answer: string;
  highlight?: boolean;
}

const FAQ_ITEMS: FAQItem[] = [
  {
    id: 'protecao-audio',
    category: 'protecao',
    question: 'Minhas músicas estão protegidas?',
    answer: 'Na página pública, os visitantes ouvem apenas uma prévia de até 85 segundos. O áudio completo fica armazenado na área privada do compositor. A prévia limita o acesso ao fonograma, mas não substitui o registro da obra nem impede, por si só, usos não autorizados.',
    highlight: true
  },
  {
    id: 'previa-audio',
    category: 'protecao',
    question: 'Como funciona a prévia protegida de 85 segundos?',
    answer: 'Ao cadastrar uma música, você envia o áudio completo e a plataforma gera uma prévia pública de até 85 segundos. O visitante ouve esse trecho no player; o arquivo completo permanece na área privada do compositor.',
    highlight: true
  },
  {
    id: 'ecad-direitos',
    category: 'direitos',
    question: 'Como ficam meus direitos autorais e os pagamentos do ECAD?',
    answer: 'A autorização de gravação não transfere automaticamente a autoria da composição. Os usos permitidos e as condições de pagamento dependem do termo aceito pelas partes. A arrecadação e a distribuição de direitos de execução pública seguem as regras do ECAD e da sociedade de gestão coletiva à qual você estiver filiado; mantenha seus cadastros de obra e fonograma atualizados.',
    highlight: true
  },
  {
    id: 'validacao-documento',
    category: 'direitos',
    question: 'Preciso liberar a gravação da minha música?',
    answer: 'Sim. Antes da gravação, compositor e interessado devem acertar as condições de uso da obra. Após o acordo, o compositor pode emitir um termo de liberação em PDF, com código único que pode ser consultado na página de validação da plataforma. Confira os dados e as condições do termo antes de autorizar.',
  },
  {
    id: 'cnpj-sociedade',
    category: 'plataforma',
    question: 'Preciso ter CNPJ ou ser filiado a uma sociedade de gestão coletiva?',
    answer: 'Você pode criar sua conta como pessoa física, informando seu CPF. A filiação a uma sociedade de gestão coletiva não é exigida para cadastrar seu catálogo na plataforma. Se você já for filiado, pode informar essa associação no perfil.',
  },
  {
    id: 'divulgacao-whatsapp',
    category: 'plataforma',
    question: 'Como faço para divulgar minhas músicas para artistas e empresários?',
    answer: 'Com uma assinatura ativa, seu perfil e suas músicas publicadas ficam disponíveis por links que você pode compartilhar com artistas, empresários e produtores pelo WhatsApp ou pelas redes sociais. Eles podem ouvir a prévia no navegador, sem instalar um aplicativo.',
  },
  {
    id: 'cancelamento-planos',
    category: 'pagamentos',
    question: 'Posso alterar de plano ou cancelar minha assinatura quando quiser?',
    answer: 'Você pode gerenciar seu plano na área de assinatura do painel. Para cancelar a renovação, abra o portal de cobrança. Não há multa de cancelamento, e o acesso permanece até o fim do período pago. As condições de troca de plano e de reembolso aparecem no checkout e nos Termos de Uso.',
  },
  {
    id: 'como-artista-grava',
    category: 'plataforma',
    question: 'Sou artista ou produtor e gostei de uma música. Como faço para gravar?',
    answer: 'Acesse o perfil público do compositor, escolha a música e envie uma proposta pelo botão de interesse. O compositor poderá analisar a solicitação e negociar as condições com você. A gravação deve ocorrer após o acordo e a autorização correspondente.',
  }
];

export const FAQSection: React.FC = () => {
  const { hash } = useLocation();
  const [openId, setOpenId] = useState<string | null>('protecao-audio');
  const [selectedCategory, setSelectedCategory] = useState<'todos' | 'protecao' | 'direitos' | 'pagamentos' | 'plataforma'>('todos');

  useEffect(() => {
    if (hash === '#ecad-direitos') setOpenId('ecad-direitos');
  }, [hash]);

  const filteredItems = FAQ_ITEMS.filter(item => {
    if (selectedCategory === 'todos') return true;
    return item.category === selectedCategory;
  });

  const toggleItem = (id: string) => {
    setOpenId(openId === id ? null : id);
  };

  return (
    <section id="faq" className="relative scroll-mt-24 overflow-hidden border-t border-amber-500/20 bg-[#061326] py-16 text-white md:py-20">
      <img src="/faq-studio.webp" alt="" aria-hidden="true" className="absolute inset-y-0 left-0 h-full w-full object-cover object-left opacity-90 lg:w-[36%]" />
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#061326] via-35% to-[#061326]" />
      {/* Glow de ambientação */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-amber-500/10 blur-[150px] rounded-full pointer-events-none" />

      <div className="relative z-10 mx-auto grid max-w-[1536px] gap-10 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.25fr] lg:gap-14 lg:pl-[29%] xl:pr-16">
        
        {/* Header da Seção */}
        <div className="max-w-md space-y-5 text-left">
          <h2 className="font-serif text-4xl leading-tight tracking-tight text-white sm:text-5xl">
            Dúvidas frequentes
          </h2>

          <p className="text-lg leading-relaxed text-slate-200">
            Transparência para você compor com ainda mais tranquilidade.
          </p>

          <div className="grid grid-cols-3 gap-4 pt-5">
            <div><ShieldCheck className="mb-3 h-9 w-9 text-amber-400" /><strong className="font-serif text-sm">Seguro</strong><p className="mt-1 text-xs leading-relaxed text-slate-400">Seus direitos sempre respeitados</p></div>
            <div><MessageCircle className="mb-3 h-9 w-9 text-amber-400" /><strong className="font-serif text-sm">Conexões reais</strong><p className="mt-1 text-xs leading-relaxed text-slate-400">Com artistas, produtores e selos</p></div>
            <div><HelpCircle className="mb-3 h-9 w-9 text-amber-400" /><strong className="font-serif text-sm">Do seu lado</strong><p className="mt-1 text-xs leading-relaxed text-slate-400">Em todas as fases da sua jornada</p></div>
          </div>
        </div>

        {/* Filtros rápidos por categoria */}
        <div className="hidden items-center justify-center gap-2 overflow-x-auto pb-2 no-scrollbar text-xs">
          {[
            { id: 'todos', label: 'Todas as Dúvidas' },
            { id: 'protecao', label: 'Proteção & Áudio' },
            { id: 'pagamentos', label: 'Negociações & PIX' },
            { id: 'direitos', label: 'ECAD & Direitos Autorais' },
            { id: 'plataforma', label: 'Uso & Divulgação' }
          ].map(cat => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id as any)}
                className={`px-4 py-2 rounded-full whitespace-nowrap transition cursor-pointer font-medium ${
                  isSelected
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-md'
                    : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Lista Accordion */}
        <div className="space-y-0 self-start border-y border-slate-600/80">
          {filteredItems.map(item => {
            const isOpen = openId === item.id;
            return (
              <div
                key={item.id}
                id={item.id}
                className={`border-b border-slate-600/80 transition-all duration-300 last:border-b-0 ${
                  isOpen
                    ? 'bg-[#0d1b30]/95'
                    : 'bg-transparent hover:bg-white/[0.03]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 p-4 text-left transition sm:px-5"
                  aria-expanded={isOpen}
                >
                  <span className="font-serif font-bold text-base sm:text-lg text-white flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-lg leading-none text-[#071426]">{isOpen ? '−' : '+'}</span>
                    <span>{item.question}</span>
                  </span>

                  <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${isOpen ? 'rotate-180' : ''}`} />
                </button>

                {isOpen && (
                  <div className="animate-fadeIn px-5 pb-5 pl-14 text-sm leading-relaxed text-slate-300">
                    <p>{item.answer}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Box de Contato e Ajuda Adicional */}
        <div className="hidden p-6 sm:p-8 rounded-3xl bg-slate-900/60 border border-slate-800 text-center space-y-4 max-w-2xl mx-auto">
          <h3 className="text-lg font-bold text-white font-serif">Não encontrou a resposta que procurava?</h3>
          <p className="text-xs text-slate-400 leading-relaxed max-w-md mx-auto">
            Nossa equipe de suporte está pronta para esclarecer qualquer dúvida sobre seu catálogo, direitos e termos de autorização.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <a
              href={`https://wa.me/55${APP_CONFIG.contact.whatsapp.replace(/\D/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/20 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chamar no WhatsApp</span>
            </a>
            <a
              href={`mailto:${APP_CONFIG.contact.email}`}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-semibold text-xs border border-slate-700 transition"
            >
              <Mail className="w-4 h-4 text-amber-400" />
              <span>Enviar e-mail de suporte</span>
            </a>
          </div>
        </div>

      </div>
    </section>
  );
};
