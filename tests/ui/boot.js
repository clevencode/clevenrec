// Um erro vai para o terminal, mesmo de sintaxe: nunca abre uma janela na tela de quem está a trabalhar.
process.on('uncaughtException', (err) => {
  console.error(err);
  require('electron').app.exit(1);
});
require('./main');
