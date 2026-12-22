/* Endereço usado nos links de compartilhar. Troque aqui quando o domínio novo existir. */
export const SITE = 'https://vicfmir.github.io/RUMOS/';

/* Supabase do ranking dos desafios e das métricas de uso (veja supabase.sql).
   Preencha com a URL do projeto e a chave anon (pública). Vazio = sem ranking e sem métricas. */
export const RANK = {
  url: 'https://jnukcpliitrfnegletvz.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpudWtjcGxpaXRyZm5lZ2xldHZ6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5MTYwMTgsImV4cCI6MjExMzQ5MjAxOH0.POBQEaQtdrA1oyOOFE7TycPofobe741ORaSf5vKOng4',
};

/* A prévia dentro do Claude bloqueia imagens de fora e usa o relevo embutido.
   Qualquer outro endereço usa satélite. */
export const IN_CLAUDE = /claude|anthropic/.test(location.hostname);
export const SATELLITE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
export const RELIEF = { url: 'brasil.jpg', bounds: [[-35, -75], [6, -32]] };

export const BRAZIL = [[-33.8, -74], [5.3, -34.8]];

export const UF_NAMES = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal',
  ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul',
  MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí',
  RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima',
  SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins',
};
