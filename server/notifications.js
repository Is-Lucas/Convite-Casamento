const recipient = 'marialuisaa0185@gmail.com';

async function sendNotification(env, subject, lines) {
 const key = env.RESEND_API_KEY?.trim();
 const from = env.NOTIFICATION_FROM_EMAIL?.trim();
 if (!key && !from) return;
 if (!key || !from) {
  console.error('E-mail do convite: configuração incompleta.');
  return;
 }

 try {
  const response = await fetch('https://api.resend.com/emails', {
   method: 'POST',
   headers: {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json'
   },
   body: JSON.stringify({ from, to: [recipient], subject, text: lines.join('\n') }),
   signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) console.error('E-mail do convite: Resend retornou HTTP', response.status);
 } catch {
  console.error('E-mail do convite: falha ao acessar o Resend.');
 }
}

export function notifyRsvp(env, name, answer, people, note) {
 const attending = answer === 'yes';
 return sendNotification(env, attending ? 'Presença confirmada' : 'Convidado informou ausência', [
  `Convidado: ${name}`,
  `Resposta: ${attending ? 'Vai comparecer' : 'Não vai comparecer'}`,
  `Pessoas confirmadas: ${people}`,
  ...(note ? [`Observação: ${note}`] : [])
 ]);
}

export function notifyGiftApproval(env, contribution, cents) {
 const amount = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
 return sendNotification(env, 'Pagamento de presente aprovado', [
  `Convidado: ${contribution.guest_name}`,
  `Presente: ${contribution.gift_name}`,
  `Valor aprovado: ${amount}`
 ]);
}
