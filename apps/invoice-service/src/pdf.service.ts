import { Injectable } from '@nestjs/common';
import * as puppeteer from 'puppeteer';
import * as Handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class PdfService {
  private defaultTemplate: string;

  constructor() {
    // Load default template
    const templatePath = path.join(__dirname, 'templates', 'default-invoice.hbs');
    this.defaultTemplate = fs.readFileSync(templatePath, 'utf-8');
  }

  async generatePdf(invoiceData: any, customTemplate?: string): Promise<Buffer> {
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    try {
      const page = await browser.newPage();

      // Compile template
      const template = Handlebars.compile(customTemplate || this.defaultTemplate);
      const html = template(invoiceData);

      // Set content and generate PDF
      await page.setContent(html, {
        waitUntil: 'networkidle0',
      });

      const pdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '20mm',
          right: '15mm',
          bottom: '20mm',
          left: '15mm',
        },
      });

      return Buffer.from(pdf);
    } finally {
      await browser.close();
    }
  }

  async generatePreview(invoiceData: any, customTemplate?: string): Promise<string> {
    const template = Handlebars.compile(customTemplate || this.defaultTemplate);
    return template(invoiceData);
  }
}
