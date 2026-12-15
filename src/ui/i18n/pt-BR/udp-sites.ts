/** Chamadas e jogos na nuvem por UDP, por site (FEAT-163). */
export const udpSites = {
  title: 'Chamadas e jogos na nuvem',
  intro:
    'Por padrão, o Glove só deixa voz, vídeo e jogo na nuvem usarem UDP por um proxy, para o seu IP não vazar. Sem proxy, isso força TCP: mais atraso e travadas. Nos sites desta lista, numa janela normal sem proxy, o Glove libera UDP: o IP local continua escondido, e o site vê o seu IP público, como já vê sem proxy.',
  howTo:
    'Para pôr um site na lista, abra-o e ligue "Chamadas e jogos na nuvem" no escudo da barra.',
  toggleLabel: 'Chamadas e jogos na nuvem',
  toggleDetail: 'Voz e jogo com menos atraso; o site vê o seu IP público.',
  sitesTitle: 'Sites com UDP liberado',
  sitesEmpty: 'Nenhum site. Voz, vídeo e jogo na nuvem usam só TCP fora de um proxy.',
  removeSite: (site: string) => `Tirar ${site} da lista`,
  removeSiteShort: 'Tirar',
  keywords:
    'udp webrtc chamada voz vídeo discord meet teams jogo na nuvem xbox geforce atraso ping ip',
} as const;
