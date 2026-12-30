const BRAZIL = '55';
const withCountryCode = (phone: string) => (phone.length > 11 ? phone : BRAZIL + phone);

/** Link para conversar com a loja; `message` já aparece escrita para a pessoa enviar. */
export const whatsappUrl = (phone: string, message?: string) =>
  `https://wa.me/${withCountryCode(phone)}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
