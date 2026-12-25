import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  TableOfContents,
  Header,
  Footer,
  PageNumber,
  AlignmentType,
} from 'docx';
import PptxGenJS from 'pptxgenjs';
import PDFDocument from 'pdfkit';

export const REPORT_SECTIONS = [
  'Cover Page', 'Certificate', 'Declaration', 'Acknowledgement', 'Abstract',
  'Table of Contents', 'Introduction', 'Problem Statement', 'Objectives', 'Scope',
  'Literature Review', 'Existing System', 'Proposed System', 'Methodology',
  'System Architecture', 'Modules', 'Implementation', 'Results', 'Testing',
  'Conclusion', 'Future Scope', 'References',
];

export const PRESENTATION_SLIDES = [
  'Title', 'Introduction', 'Problem Statement', 'Objectives', 'Existing System',
  'Proposed System', 'Methodology', 'Technology Stack', 'Architecture',
  'Modules', 'Results', 'Conclusion', 'Future Scope', 'Thank You',
];

export const POSTER_SECTIONS = [
  'Project Title', 'Team', 'Institution', 'Problem', 'Objectives',
  'Methodology', 'Architecture', 'Key Results', 'Conclusion', 'Contact',
];

const dataFieldMap = {
  'Abstract': 'abstract',
  'Problem Statement': 'problemStatement',
  'Objectives': 'objectives',
  'Scope': 'scope',
  'Literature Review': 'literatureReview',
  'Existing System': 'existingSystem',
  'Proposed System': 'proposedSystem',
  'Methodology': 'methodology',
  'System Architecture': 'systemArchitecture',
  'Modules': 'modules',
  'Implementation': 'implementation',
  'Results': 'results',
  'Testing': 'testing',
  'Conclusion': 'conclusion',
  'Future Scope': 'futureScope',
  'References': 'references',
  'Introduction': 'abstract',
  'Problem': 'problemStatement',
  'Technology Stack': 'technologies',
  'Architecture': 'systemArchitecture',
};

export function buildDocumentSections(type, academicData, projectTitle) {
  const sectionTitles =
    type === 'presentation' ? PRESENTATION_SLIDES :
    type === 'poster' ? POSTER_SECTIONS :
    REPORT_SECTIONS;

  return sectionTitles.map((title, index) => {
    const field = dataFieldMap[title];
    let content = '';

    if (title === 'Cover Page' || title === 'Title' || title === 'Project Title') {
      content = academicData.projectTitle || projectTitle;
    } else if (title === 'Team') {
      content = (academicData.teamMembers || [])
        .map((m) => `${m.name}${m.registerNumber ? ` (${m.registerNumber})` : ''}`)
        .join(', ');
    } else if (title === 'Institution') {
      content = academicData.institution || '';
    } else if (field && academicData[field]) {
      content = academicData[field];
    }

    return {
      id: `section-${index}`,
      title,
      order: index,
      enabled: true,
      customized: false,
      blocks: [{
        id: `block-${index}`,
        type: title.includes('Cover') || title === 'Title' ? 'heading' : 'paragraph',
        content,
        level: title.includes('Cover') || title === 'Title' ? 1 : 0,
        order: 0,
      }],
    };
  });
}

export function getAffectedDocuments(academicData, oldData, documents) {
  const changedFields = Object.keys(academicData).filter(
    (key) => JSON.stringify(academicData[key]) !== JSON.stringify(oldData?.[key])
  );

  if (changedFields.length === 0) return [];

  return documents.map((doc) => ({
    _id: doc._id,
    title: doc.title,
    type: doc.type,
    affected: true,
  }));
}

// Task 3.3: Enhanced DOCX generation with Auto TOC, Page Numbers, and Figure/Table Numbering
export async function generateDocx(sections, title) {
  let figureCounter = 1;
  let tableCounter = 1;
  let sectionCounter = 1;

  const children = [];

  // Title / Cover Page Header
  children.push(
    new Paragraph({
      text: title,
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    })
  );

  // Task 3.3: Automatic Table of Contents
  children.push(
    new Paragraph({
      text: 'Table of Contents',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 200 },
    })
  );
  children.push(
    new TableOfContents('Table of Contents', {
      hyperCmd: 'TOC',
      hyperParams: '\\o "1-3" \\h \\z \\u',
    })
  );

  sections.filter((s) => s.enabled !== false).forEach((section) => {
    if (section.title === 'Table of Contents') return;

    // Section Heading with auto-numbering
    children.push(
      new Paragraph({
        text: `${sectionCounter}. ${section.title}`,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 300, after: 150 },
      })
    );
    sectionCounter++;

    section.blocks?.forEach((block) => {
      if (!block.content) return;

      // Task 3.3: Automatic Figure and Table caption numbering
      let blockText = block.content;
      if (block.type === 'figure' || block.type === 'image') {
        blockText = `[Figure ${figureCounter++}: ${block.content}]`;
      } else if (block.type === 'table') {
        blockText = `[Table ${tableCounter++}: ${block.content}]`;
      }

      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: blockText,
              bold: block.type === 'heading',
              italic: block.type === 'quote' || block.type === 'figure',
              font: 'Times New Roman',
              size: block.type === 'heading' ? 28 : 24, // 12pt body font
            }),
          ],
          spacing: { after: 120 },
        })
      );
    });
  });

  const doc = new Document({
    sections: [
      {
        properties: {},
        // Task 3.3: Running Footer with Page Numbers
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: 'Page ', font: 'Times New Roman' }),
                  PageNumber.CURRENT,
                  new TextRun({ text: ' of ', font: 'Times New Roman' }),
                  PageNumber.TOTAL_PAGES,
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

export async function generatePptx(sections, title) {
  const pptx = new PptxGenJS();
  pptx.title = title;

  sections.filter((s) => s.enabled !== false).forEach((section) => {
    const slide = pptx.addSlide();
    slide.addText(section.title, { x: 0.5, y: 0.3, w: 9, h: 0.8, fontSize: 24, bold: true, color: '1E3A8A' });
    const content = section.blocks?.map((b) => b.content).filter(Boolean).join('\n\n') || '';
    if (content) {
      slide.addText(content, { x: 0.5, y: 1.2, w: 9, h: 4, fontSize: 14, color: '0F172A' });
    }
  });

  return pptx.write({ outputType: 'nodebuffer' });
}

export function generatePdf(sections, title) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({ margin: 72 });

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(22).fillColor('#1E3A8A').text(title, { align: 'center' });
    doc.moveDown(2);

    sections.filter((s) => s.enabled !== false).forEach((section, i) => {
      doc.fontSize(16).fillColor('#1E3A8A').text(`${i + 1}. ${section.title}`);
      doc.moveDown(0.5);
      const content = section.blocks?.map((b) => b.content).filter(Boolean).join('\n\n') || '';
      if (content) {
        doc.fontSize(12).fillColor('#0F172A').text(content, { align: 'justify' });
      }
      doc.moveDown(1.5);
    });

    doc.end();
  });
}
