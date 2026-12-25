export function formatCitation(ref, style = 'APA', index = 1) {
  const authors = Array.isArray(ref.authors) && ref.authors.length ? ref.authors.join(', ') : 'Unknown Author';
  const year = ref.year || 'n.d.';

  switch (style) {
    case 'IEEE':
      return `[${index}] ${authors}, "${ref.title}," ${ref.journal || ref.publisher || 'Online'}, ${year}.`;
    case 'MLA':
      return `${authors}. "${ref.title}." ${ref.journal || ref.publisher || 'Web'}, ${year}.`;
    case 'Chicago':
      return `${authors}. "${ref.title}." ${ref.journal || ref.publisher || ''} (${year}).`;
    case 'APA':
    default:
      return `${authors} (${year}). ${ref.title}. ${ref.journal ? `${ref.journal}` : ref.publisher || ''}${ref.doi ? `. https://doi.org/${ref.doi}` : ''}`;
  }
}

export function formatInTextCitation(ref, style = 'APA', index = 1) {
  const firstAuthor = Array.isArray(ref.authors) && ref.authors.length ? ref.authors[0].split(' ').pop() : 'Unknown';
  const year = ref.year || 'n.d.';

  switch (style) {
    case 'IEEE':
      return `[${index}]`;
    case 'MLA':
      return `(${firstAuthor})`;
    case 'Chicago':
      return `(${firstAuthor} ${year})`;
    case 'APA':
    default:
      return `(${firstAuthor}, ${year})`;
  }
}
