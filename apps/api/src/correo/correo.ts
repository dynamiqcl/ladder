import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import { Logger } from '@nestjs/common';
import nodemailer, { Transporter } from 'nodemailer';
import { Config } from '../config';

export interface Mensaje {
  para: string;
  asunto: string;
  texto: string;
  html?: string;
}

/** Contrato de envío de correo: SMTP (Mailpit) en local, Amazon SES en AWS. */
export interface Correo {
  enviar(m: Mensaje): Promise<void>;
}

export const CORREO = Symbol('CORREO');

export class CorreoSmtp implements Correo {
  private readonly transporte: Transporter;
  constructor(private readonly config: Config) {
    this.transporte = nodemailer.createTransport({ host: config.SMTP_HOST, port: config.SMTP_PORT, secure: false });
  }
  async enviar(m: Mensaje) {
    await this.transporte.sendMail({ from: this.config.MAIL_FROM, to: m.para, subject: m.asunto, text: m.texto, html: m.html });
  }
}

export class CorreoSes implements Correo {
  private readonly cliente: SESv2Client;
  private readonly log = new Logger('CorreoSes');
  constructor(private readonly config: Config) {
    this.cliente = new SESv2Client({ region: config.AWS_REGION });
  }
  async enviar(m: Mensaje) {
    await this.cliente.send(
      new SendEmailCommand({
        FromEmailAddress: this.config.MAIL_FROM,
        Destination: { ToAddresses: [m.para] },
        Content: {
          Simple: {
            Subject: { Data: m.asunto, Charset: 'UTF-8' },
            Body: {
              Text: { Data: m.texto, Charset: 'UTF-8' },
              ...(m.html ? { Html: { Data: m.html, Charset: 'UTF-8' } } : {}),
            },
          },
        },
      }),
    );
    this.log.debug(`Correo enviado a ${m.para}`);
  }
}

export function crearCorreo(config: Config): Correo {
  return config.MAIL_PROVIDER === 'ses' ? new CorreoSes(config) : new CorreoSmtp(config);
}
