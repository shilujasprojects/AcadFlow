import crypto from 'crypto';

export const PAGE_CATALOG = [
  // Preliminary Pages
  { key: 'title_page', pageType: 'title_page', label: 'Title Page', category: 'Preliminary Pages', description: 'Cover & title page with project title, college details, logo, guide & students' },
  { key: 'declaration', pageType: 'declaration', label: 'Declaration', category: 'Preliminary Pages', description: 'Student declaration statement with signatures, place & date' },
  { key: 'certificate', pageType: 'certificate', label: 'Certificate', category: 'Preliminary Pages', description: 'Bonafide certificate with college, guide, HOD & examiner signatures' },
  { key: 'acknowledgement', pageType: 'acknowledgement', label: 'Acknowledgement', category: 'Preliminary Pages', description: 'Gratitude & acknowledgement page' },
  { key: 'abstract', pageType: 'abstract', label: 'Abstract', category: 'Preliminary Pages', description: 'Executive summary of project & keywords' },
  { key: 'toc', pageType: 'toc', label: 'Table of Contents', category: 'Preliminary Pages', description: 'Auto-generated contents with chapter/heading hierarchy & page numbers' },
  { key: 'list_of_figures', pageType: 'list_of_figures', label: 'List of Figures', category: 'Preliminary Pages', description: 'Auto-generated list of all figures and page numbers' },
  { key: 'list_of_tables', pageType: 'list_of_tables', label: 'List of Tables', category: 'Preliminary Pages', description: 'Auto-generated list of all tables and page numbers' },
  { key: 'abbreviations', pageType: 'abbreviations', label: 'Abbreviations', category: 'Preliminary Pages', description: 'List of acronyms and abbreviations used in the report' },
  { key: 'notations', pageType: 'notations', label: 'Notations', category: 'Preliminary Pages', description: 'Mathematical symbols, units and notations' },

  // Main Documentation Presets
  {
    key: 'chapter_1',
    pageType: 'chapter',
    label: 'Chapter 1 – Introduction',
    category: 'Main Documentation',
    description: 'Introduction, objectives, scope of the study & significance',
    presetTitle: 'INTRODUCTION',
    presetHeadings: [
      { level: 1, title: 'GENERAL' },
      { level: 1, title: 'OBJECTIVES' },
      { level: 1, title: 'SCOPE OF THE STUDY' },
      { level: 2, title: 'Environmental Scope' },
      { level: 2, title: 'Construction Scope' },
      { level: 2, title: 'Material Scope' },
      { level: 1, title: 'SIGNIFICANCE OF THE STUDY' },
    ],
  },
  {
    key: 'chapter_2',
    pageType: 'chapter',
    label: 'Chapter 2 – Literature Survey',
    category: 'Main Documentation',
    description: 'Literature review, previous studies, research gap & summary',
    presetTitle: 'LITERATURE SURVEY',
    presetHeadings: [
      { level: 1, title: 'GENERAL' },
      { level: 1, title: 'LITERATURE REVIEW' },
      { level: 2, title: 'Previous Study 1' },
      { level: 2, title: 'Previous Study 2' },
      { level: 1, title: 'RESEARCH GAP' },
      { level: 1, title: 'SUMMARY OF LITERATURE' },
    ],
  },
  {
    key: 'chapter_3',
    pageType: 'chapter',
    label: 'Chapter 3 – Materials and Methodology',
    category: 'Main Documentation',
    description: 'Materials, characterisation tests, mix/design methodology & figures',
    presetTitle: 'MATERIALS AND METHODOLOGY',
    presetHeadings: [
      { level: 1, title: 'GENERAL' },
      { level: 1, title: 'MATERIALS USED' },
      { level: 1, title: 'METHODOLOGY' },
    ],
  },
  {
    key: 'chapter_4',
    pageType: 'chapter',
    label: 'Chapter 4 – Experimental Analysis',
    category: 'Main Documentation',
    description: 'Experimental setup, specimen preparation & analysis',
    presetTitle: 'EXPERIMENTAL ANALYSIS',
    presetHeadings: [
      { level: 1, title: 'GENERAL' },
      { level: 1, title: 'EXPERIMENTAL SETUP' },
      { level: 1, title: 'RESULTS AND DISCUSSION' },
    ],
  },
  {
    key: 'chapter_5',
    pageType: 'chapter',
    label: 'Chapter 5 – Standard Material Testing',
    category: 'Main Documentation',
    description: 'Standard laboratory material tests, observations & comparisons',
    presetTitle: 'STANDARD MATERIAL TESTING',
    presetHeadings: [
      { level: 1, title: 'GENERAL' },
      { level: 1, title: 'TEST PROCEDURES' },
      { level: 1, title: 'TEST RESULTS' },
    ],
  },

  // Final Pages
  { key: 'summary', pageType: 'summary', label: 'Summary', category: 'Final Pages', description: 'Summary of findings, conclusions & future scope' },
  { key: 'references', pageType: 'references', label: 'References', category: 'Final Pages', description: 'Academic references & bibliography entries' },

  // Custom Page
  { key: 'custom', pageType: 'custom', label: 'Custom Page', category: 'Custom', description: 'Blank structured academic page with headings, paragraphs, images & tables' },
];

export function uid(prefix = 'id') {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function toLowerRoman(num) {
  if (!num || num <= 0) return '';
  const map = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'],
    [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
  ];
  let n = Math.floor(num);
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export function getDefaultPageSettings(pageType) {
  const isUnnumbered = pageType === 'title_page' || pageType === 'declaration' || pageType === 'certificate';
  const isPreliminary = [
    'title_page', 'declaration', 'certificate', 'acknowledgement',
    'abstract', 'toc', 'list_of_figures', 'list_of_tables',
    'abbreviations', 'notations',
  ].includes(pageType);

  return {
    fontFamily: 'Times New Roman',
    fontSize: 12,
    lineSpacing: 1.5,
    paragraphSpacing: 8,
    alignment: pageType === 'title_page' ? 'center' : 'justify',
    marginTop: 25.4,
    marginBottom: 25.4,
    marginLeft: 31.75,
    marginRight: 25.4,
    showPageNumber: !isUnnumbered,
    numberingGroup: isUnnumbered ? 'none' : isPreliminary ? 'roman' : 'arabic',
  };
}

export function createDefaultPageData(pageType, options = {}) {
  const ad = options.academicData || {};
  const projectTitle = options.projectTitle || ad.projectTitle || '';
  const studentsFromProject =
    Array.isArray(ad.teamMembers) && ad.teamMembers.length > 0
      ? ad.teamMembers.map((m) => ({
          name: m.name || '',
          registerNumber: m.registerNumber || '',
        }))
      : [{ name: ad.studentName || '', registerNumber: ad.registerNumber || '' }];

  switch (pageType) {
    case 'title_page':
      return {
        projectTitle,
        subtitle: '',
        submissionStatement:
          'A PROJECT REPORT\nSubmitted in partial fulfillment of the requirements for the award of the degree of',
        courseName: ad.course || 'BACHELOR OF TECHNOLOGY',
        departmentName: ad.department || '',
        collegeName: ad.institution || '',
        universityName: '',
        additionalCollegeDetails: '',
        academicYear: ad.academicYear || '',
        submissionMonthYear: '',
        projectGuideName: ad.guide || '',
        guideDesignation: 'Assistant Professor',
        studentNames: studentsFromProject,
        collegeLogo: null,
      };
    case 'declaration':
      return {
        heading: 'DECLARATION',
        content:
          'We hereby declare that the project work entitled "' +
          (projectTitle || '[Project Title]') +
          '" submitted in partial fulfillment of the requirements for the award of the degree is a record of original work carried out by us under the supervision and guidance of our project guide, and has not formed the basis for the award of any other degree or diploma.',
        students: studentsFromProject.map((s) => ({
          name: s.name,
          registerNumber: s.registerNumber,
          signatureLabel: 'Signature of Student',
        })),
        place: '',
        date: '',
      };
    case 'certificate':
      return {
        heading: 'BONAFIDE CERTIFICATE',
        collegeDetails: [ad.institution, ad.department].filter(Boolean).join('\n'),
        statement:
          'Certified that this project report entitled "' +
          (projectTitle || '[Project Title]') +
          '" is the bonafide work of the above student(s) who carried out the project work under my supervision.',
        studentsSummary: studentsFromProject
          .filter((s) => s.name || s.registerNumber)
          .map((s) => `${s.name}${s.registerNumber ? ` (${s.registerNumber})` : ''}`)
          .join(', '),
        guideName: ad.guide || '',
        guideDesignation: 'Project Guide',
        guideDepartment: ad.department || '',
        hodName: '',
        hodDesignation: 'Head of the Department',
        hodDepartment: ad.department || '',
        signaturePositions: 'side-by-side',
        showExaminers: true,
        examiner1Label: 'Internal Examiner',
        examiner2Label: 'External Examiner',
        place: '',
        date: '',
        collegeLogo: null,
      };
    case 'acknowledgement':
      return {
        heading: 'ACKNOWLEDGEMENT',
        content:
          'We express our sincere gratitude to the Management, Principal, Head of the Department, and our Project Guide for their constant support, valuable guidance, and encouragement throughout the successful completion of this project.\n\nWe also thank all faculty members, lab technicians, our parents, and friends who directly or indirectly contributed to this work.',
        signOff: studentsFromProject.map((s) => s.name).filter(Boolean).join(', '),
      };
    case 'abstract':
      return {
        heading: 'ABSTRACT',
        content: ad.abstract || '',
        keywords: '',
      };
    case 'toc':
      return {
        heading: 'TABLE OF CONTENTS',
        includePreliminary: true,
        maxDepth: 4,
        continuationIndex: 0,
        startEntryIndex: 0,
        maxEntriesPerPage: 28,
      };
    case 'list_of_figures':
      return {
        heading: 'LIST OF FIGURES',
        continuationIndex: 0,
        startEntryIndex: 0,
        maxEntriesPerPage: 28,
      };
    case 'list_of_tables':
      return {
        heading: 'LIST OF TABLES',
        continuationIndex: 0,
        startEntryIndex: 0,
        maxEntriesPerPage: 28,
      };
    case 'abbreviations':
      return {
        heading: 'LIST OF ABBREVIATIONS',
        items: [{ id: uid('abbr'), abbr: '', fullForm: '' }],
      };
    case 'notations':
      return {
        heading: 'LIST OF NOTATIONS',
        items: [{ id: uid('not'), symbol: '', description: '', unit: '' }],
      };
    case 'chapter': {
      const blocks = [];
      if (options.introText) {
        blocks.push({
          id: uid('blk'),
          type: 'paragraph',
          content: options.introText,
          bold: false,
          italic: false,
          align: 'justify',
        });
      }
      if (Array.isArray(options.presetHeadings)) {
        for (const h of options.presetHeadings) {
          blocks.push({
            id: uid('blk'),
            type: 'heading',
            level: h.level || 1,
            title: h.title || '',
          });
          if (h.content) {
            blocks.push({
              id: uid('blk'),
              type: 'paragraph',
              content: h.content,
              bold: false,
              italic: false,
              align: 'justify',
            });
          }
        }
      } else if (!options.isContinuation) {
        blocks.push({
          id: uid('blk'),
          type: 'heading',
          level: 1,
          title: 'GENERAL',
        });
        blocks.push({
          id: uid('blk'),
          type: 'paragraph',
          content: '',
          bold: false,
          italic: false,
          align: 'justify',
        });
      }
      return {
        chapterTitle: options.chapterTitle || options.presetTitle || 'NEW CHAPTER',
        isContinuation: Boolean(options.isContinuation),
        continuationSubtitle: options.continuationSubtitle || '',
        blocks,
      };
    }
    case 'summary':
      return {
        heading: 'SUMMARY AND CONCLUSIONS',
        blocks: [
          {
            id: uid('blk'),
            type: 'paragraph',
            content: ad.conclusion || '',
            bold: false,
            italic: false,
            align: 'justify',
          },
        ],
      };
    case 'references':
      return {
        heading: 'REFERENCES',
        citationStyle: 'IEEE',
        entries: [],
      };
    case 'custom':
    default:
      return {
        heading: options.customHeading || 'CUSTOM SECTION',
        showHeading: true,
        blocks: [
          {
            id: uid('blk'),
            type: 'paragraph',
            content: '',
            bold: false,
            italic: false,
            align: 'justify',
          },
        ],
      };
  }
}

export function createPage(pageType, options = {}) {
  const catalogEntry = PAGE_CATALOG.find(
    (c) => (options.catalogKey && c.key === options.catalogKey) || c.pageType === pageType
  );
  const title =
    options.title ||
    (pageType === 'chapter'
      ? options.isContinuation
        ? `${options.chapterTitle || 'Chapter'} (Cont.)`
        : options.chapterTitle || catalogEntry?.presetTitle || 'Chapter'
      : catalogEntry?.label || 'Custom Page');

  return {
    id: uid('page'),
    pageType,
    title,
    order: options.order ?? 0,
    settings: {
      ...getDefaultPageSettings(pageType),
      ...(options.settings || {}),
    },
    data: createDefaultPageData(pageType, {
      ...options,
      presetTitle: options.chapterTitle || catalogEntry?.presetTitle,
      presetHeadings: options.presetHeadings ?? catalogEntry?.presetHeadings,
    }),
  };
}

export function buildStarterAcademicPages({ mode = 'title_only', selectedKeys = [], academicData = {}, projectTitle = '' }) {
  const keysToCreate =
    mode === 'full_report'
      ? PAGE_CATALOG.filter((c) => c.key !== 'custom').map((c) => c.key)
      : mode === 'seminar_report'
      ? ['title_page', 'certificate', 'acknowledgement', 'abstract', 'toc', 'list_of_figures', 'list_of_tables', 'chapter_1', 'chapter_2', 'summary', 'references']
      : mode === 'selected'
      ? selectedKeys
      : ['title_page'];

  return keysToCreate.map((key, idx) => {
    const entry = PAGE_CATALOG.find((c) => c.key === key);
    if (!entry) {
      return createPage('custom', { order: idx, academicData, projectTitle });
    }
    return createPage(entry.pageType, {
      catalogKey: entry.key,
      title: entry.label,
      order: idx,
      academicData,
      projectTitle,
      presetTitle: entry.presetTitle,
      presetHeadings: entry.presetHeadings,
    });
  });
}

export function buildPagesFromTemplate(template, options = {}) {
  const rules = template?.formattingRules || {};
  const blueprint = Array.isArray(template?.pageBlueprint) ? template.pageBlueprint : [];
  const selectedIds = Array.isArray(options.selectedBlueprintIds) && options.selectedBlueprintIds.length > 0
    ? new Set(options.selectedBlueprintIds)
    : null;

  const filteredBlueprint = selectedIds
    ? blueprint.filter((bp) => selectedIds.has(bp.id))
    : blueprint;

  const unnumberedSet = new Set(rules.unnumberedPageTypes || ['title_page', 'declaration', 'certificate']);
  const prelimTypes = new Set([
    'title_page', 'declaration', 'certificate', 'acknowledgement',
    'abstract', 'toc', 'list_of_figures', 'list_of_tables',
    'abbreviations', 'notations',
  ]);

  const effectiveBlueprint = filteredBlueprint.length > 0
    ? filteredBlueprint
    : [{ id: uid('bp'), pageType: 'title_page', title: 'Title Page', headings: [] }];

  return effectiveBlueprint.map((bp, idx) => {
    const isPrelim = prelimTypes.has(bp.pageType);
    const isUnnumbered = unnumberedSet.has(bp.pageType);
    const numberingGroup = isUnnumbered
      ? 'none'
      : isPrelim
      ? rules.preliminaryNumbering || 'roman'
      : rules.mainNumbering || 'arabic';

    const pageSettings = {
      ...getDefaultPageSettings(bp.pageType),
      fontFamily: rules.fontFamily || 'Times New Roman',
      fontSize: Number(rules.fontSize) || 12,
      lineSpacing: Number(rules.lineSpacing) || 1.5,
      paragraphSpacing: Number(rules.paragraphSpacing) ?? 8,
      alignment: bp.pageType === 'title_page' ? 'center' : (rules.alignment || 'justify'),
      marginTop: Number(rules.margins?.top) || 25.4,
      marginBottom: Number(rules.margins?.bottom) || 25.4,
      marginLeft: Number(rules.margins?.left) || 31.75,
      marginRight: Number(rules.margins?.right) || 25.4,
      showPageNumber: !isUnnumbered && numberingGroup !== 'none',
      numberingGroup,
      ...(bp.settingsOverrides || {}),
    };

    const page = createPage(bp.pageType, {
      title: bp.title,
      order: idx,
      academicData: options.academicData,
      projectTitle: options.projectTitle,
      chapterTitle: bp.chapterTitle || bp.title,
      isContinuation: Boolean(bp.isChapterContinuation),
      presetHeadings: Array.isArray(bp.headings) ? bp.headings : [],
      customHeading: bp.title,
      settings: pageSettings,
    });

    if (bp.defaultContent && (bp.pageType === 'abstract' || bp.pageType === 'acknowledgement' || bp.pageType === 'declaration')) {
      page.data.content = bp.defaultContent;
    }
    if (bp.pageType === 'references' && rules.citationStyle) {
      page.data.citationStyle = rules.citationStyle;
    }
    if (bp.pageType === 'title_page' && template?.institution && !page.data.universityName) {
      page.data.universityName = template.institution;
    }

    return page;
  });
}

export function duplicatePageInList(
  pages,
  {
    sourcePageId,
    insertPosition = 'after_source', // 'after_source' | 'before_source' | 'start' | 'end' | 'after_page' | 'before_page'
    targetPageId = null,
    copyContent = true,
    copyHeadings = true,
    copyImages = true,
    copyTables = true,
    copyFormatting = true,
  }
) {
  const sourceIdx = pages.findIndex((p) => p.id === sourcePageId);
  if (sourceIdx === -1) return { pages, duplicatedPage: null };

  const source = pages[sourceIdx];
  const deepCopy = (obj) => JSON.parse(JSON.stringify(obj ?? {}));

  let newSettings = copyFormatting
    ? deepCopy(source.settings)
    : getDefaultPageSettings(source.pageType);

  let newData;
  if (!copyContent) {
    newData = createDefaultPageData(source.pageType, {
      chapterTitle: source.data?.chapterTitle ? `${source.data.chapterTitle} (Copy)` : undefined,
      presetHeadings: copyHeadings && Array.isArray(source.data?.blocks)
        ? source.data.blocks
            .filter((b) => b.type === 'heading')
            .map((b) => ({ level: b.level || 1, title: b.title || '' }))
        : undefined,
    });
    // Also allow copying images/tables selectively if user checked them even in blank copy? Usually blank starts empty; if copyHeadings is checked, keep heading skeleton.
  } else {
    newData = deepCopy(source.data);
    if (Array.isArray(newData.blocks)) {
      newData.blocks = newData.blocks
        .filter((blk) => {
          if (blk.type === 'heading' && !copyHeadings) return false;
          if (blk.type === 'figure' && !copyImages) return false;
          if (blk.type === 'table' && !copyTables) return false;
          return true;
        })
        .map((blk) => ({ ...blk, id: uid('blk') }));
    }
    if (!copyImages && newData.collegeLogo) {
      newData.collegeLogo = null;
    }
  }

  const duplicatedPage = {
    id: uid('page'),
    pageType: source.pageType,
    title: `${source.title} (Copy)`,
    order: 0,
    settings: newSettings,
    data: newData,
  };

  const next = [...pages];
  let insertAt = sourceIdx + 1;
  if (insertPosition === 'start') {
    insertAt = 0;
  } else if (insertPosition === 'end') {
    insertAt = next.length;
  } else if (insertPosition === 'before_source') {
    insertAt = sourceIdx;
  } else if (insertPosition === 'after_page' && targetPageId) {
    const tIdx = next.findIndex((p) => p.id === targetPageId);
    insertAt = tIdx === -1 ? next.length : tIdx + 1;
  } else if (insertPosition === 'before_page' && targetPageId) {
    const tIdx = next.findIndex((p) => p.id === targetPageId);
    insertAt = tIdx === -1 ? next.length : tIdx;
  }

  next.splice(insertAt, 0, duplicatedPage);
  const reordered = next.map((p, idx) => ({ ...p, order: idx }));
  return { pages: reordered, duplicatedPage };
}

export function computeDocumentStructure(pages = []) {
  let romanCount = 0;
  let arabicCount = 0;
  let chapterCounter = 0;
  let activeChapterNum = 0;
  let headingCounters = [];
  let chapterFigCounter = 0;
  let chapterTableCounter = 0;
  let globalNonChapterFig = 0;
  let globalNonChapterTable = 0;

  const pageMetaById = {};
  const tocEntries = [];
  const figureEntries = [];
  const tableEntries = [];

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const settings = page.settings || getDefaultPageSettings(page.pageType);
    const group = settings.numberingGroup || 'arabic';

    let computedPageNumber = '';
    if (group === 'roman') {
      romanCount += 1;
      computedPageNumber = toLowerRoman(romanCount);
    } else if (group === 'arabic') {
      arabicCount += 1;
      computedPageNumber = String(arabicCount);
    }

    const displayedPageNumber = settings.showPageNumber !== false ? computedPageNumber : '';
    const blockMetaById = {};

    let chapterNumberForPage = null;
    const isContinuation = Boolean(page.data?.isContinuation);

    if (page.pageType === 'chapter') {
      if (!isContinuation || activeChapterNum === 0) {
        chapterCounter += 1;
        activeChapterNum = chapterCounter;
        headingCounters = [];
        chapterFigCounter = 0;
        chapterTableCounter = 0;

        const chTitle = page.data?.chapterTitle || page.title || `Chapter ${chapterCounter}`;
        tocEntries.push({
          id: `toc-${page.id}`,
          pageId: page.id,
          type: 'chapter',
          level: 0,
          numberLabel: `Chapter ${chapterCounter}`,
          title: chTitle,
          displayText: `Chapter ${chapterCounter} – ${chTitle}`,
          pageNumber: computedPageNumber || String(i + 1),
        });
      }
      chapterNumberForPage = activeChapterNum;
    } else {
      // Preliminary or Final pages
      if (
        ['acknowledgement', 'abstract', 'list_of_figures', 'list_of_tables', 'abbreviations', 'notations'].includes(
          page.pageType
        )
      ) {
        tocEntries.push({
          id: `toc-${page.id}`,
          pageId: page.id,
          type: 'preliminary',
          level: 0,
          numberLabel: '',
          title: page.data?.heading || page.title,
          displayText: page.data?.heading || page.title,
          pageNumber: computedPageNumber,
        });
      } else if (page.pageType === 'summary' || page.pageType === 'references') {
        activeChapterNum = 0;
        headingCounters = [];
        tocEntries.push({
          id: `toc-${page.id}`,
          pageId: page.id,
          type: 'final',
          level: 0,
          numberLabel: '',
          title: page.data?.heading || page.title,
          displayText: page.data?.heading || page.title,
          pageNumber: computedPageNumber || String(i + 1),
        });
      } else if (page.pageType === 'custom' && page.data?.showHeading !== false) {
        tocEntries.push({
          id: `toc-${page.id}`,
          pageId: page.id,
          type: 'final',
          level: 0,
          numberLabel: '',
          title: page.data?.heading || page.title,
          displayText: page.data?.heading || page.title,
          pageNumber: computedPageNumber || String(i + 1),
        });
      }
    }

    const blocks = Array.isArray(page.data?.blocks) ? page.data.blocks : [];
    for (const blk of blocks) {
      if (blk.type === 'heading') {
        const level = Math.max(1, Number(blk.level) || 1);
        for (let k = 0; k < level - 1; k++) {
          if (!headingCounters[k]) headingCounters[k] = 1;
        }
        headingCounters[level - 1] = (headingCounters[level - 1] || 0) + 1;
        headingCounters.length = level;

        const numStr =
          page.pageType === 'chapter' && activeChapterNum > 0
            ? `${activeChapterNum}.${headingCounters.join('.')}`
            : headingCounters.join('.');

        blockMetaById[blk.id] = { number: numStr, level };
        tocEntries.push({
          id: `toc-${blk.id}`,
          pageId: page.id,
          blockId: blk.id,
          type: 'heading',
          level,
          numberLabel: numStr,
          title: blk.title || '',
          displayText: `${numStr} ${blk.title || ''}`.trim(),
          pageNumber: computedPageNumber || String(i + 1),
        });
      } else if (blk.type === 'figure') {
        let figNumber;
        if (page.pageType === 'chapter' && activeChapterNum > 0) {
          chapterFigCounter += 1;
          figNumber = `Fig. ${activeChapterNum}.${chapterFigCounter}`;
        } else {
          globalNonChapterFig += 1;
          figNumber = `Fig. ${globalNonChapterFig}`;
        }
        blockMetaById[blk.id] = { figNumber };
        figureEntries.push({
          id: `fig-${blk.id}`,
          pageId: page.id,
          blockId: blk.id,
          figNumber,
          caption: blk.caption || 'Untitled Figure',
          description: blk.description || '',
          imageUrl: blk.imageUrl || '',
          pageNumber: computedPageNumber || String(i + 1),
        });
      } else if (blk.type === 'table') {
        let tableNumber;
        if (page.pageType === 'chapter' && activeChapterNum > 0) {
          chapterTableCounter += 1;
          tableNumber = `Table ${activeChapterNum}.${chapterTableCounter}`;
        } else {
          globalNonChapterTable += 1;
          tableNumber = `Table ${globalNonChapterTable}`;
        }
        blockMetaById[blk.id] = { tableNumber };
        tableEntries.push({
          id: `tbl-${blk.id}`,
          pageId: page.id,
          blockId: blk.id,
          tableNumber,
          caption: blk.caption || 'Untitled Table',
          pageNumber: computedPageNumber || String(i + 1),
        });
      }
    }

    pageMetaById[page.id] = {
      pageIndex: i,
      computedPageNumber,
      displayedPageNumber,
      numberingGroup: group,
      chapterNumber: chapterNumberForPage,
      isContinuation,
      blockMetaById,
    };
  }

  return {
    pageMetaById,
    tocEntries,
    figureEntries,
    tableEntries,
    totalRomanPages: romanCount,
    totalArabicPages: arabicCount,
  };
}

export function formatReferenceEntry(entry, style = 'IEEE', index = 1) {
  if (!entry) return '';
  if (entry.customText && style === 'Custom') return entry.customText;
  const authors = Array.isArray(entry.authors)
    ? entry.authors.join(', ')
    : entry.authors || 'Unknown Author';
  const year = entry.year || 'n.d.';
  const title = entry.title || 'Untitled';
  const venue = [entry.journal, entry.publisher].filter(Boolean).join(', ');
  const volIssue = [
    entry.volume ? `vol. ${entry.volume}` : '',
    entry.issue ? `no. ${entry.issue}` : '',
    entry.pages ? `pp. ${entry.pages}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  switch (style) {
    case 'APA':
      return `${authors} (${year}). ${title}.${venue ? ` ${venue}.` : ''}${entry.doi ? ` https://doi.org/${entry.doi}` : ''}`;
    case 'MLA':
      return `${authors}. "${title}."${venue ? ` ${venue},` : ''} ${year}.`;
    case 'Chicago':
      return `${authors}. "${title}."${venue ? ` ${venue}` : ''} (${year}).`;
    case 'IEEE':
    default:
      return `[${index}] ${authors}, "${title},"${venue ? ` ${venue},` : ''}${volIssue ? ` ${volIssue},` : ''} ${year}.${entry.doi ? ` doi: ${entry.doi}.` : ''}`;
  }
}
