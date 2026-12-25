import Reference from '../models/Reference.js';
import { formatCitation, formatInTextCitation } from '../utils/citationFormatter.js';

export const getReferences = async (req, res) => {
  try {
    const filter = { user: req.user._id };
    if (req.query.project) filter.project = req.query.project;

    const references = await Reference.find(filter).sort({ createdAt: -1 });
    res.json(references);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching references', error: error.message });
  }
};

export const createReference = async (req, res) => {
  try {
    const reference = await Reference.create({ ...req.body, user: req.user._id });
    res.status(201).json(reference);
  } catch (error) {
    res.status(400).json({ message: 'Error creating reference', error: error.message });
  }
};

// Task 3.5: Lookup metadata by DOI or URL
export const lookupReferenceByDoiUrl = async (req, res) => {
  try {
    const { doiOrUrl } = req.body;
    if (!doiOrUrl) return res.status(400).json({ message: 'DOI or URL is required' });

    let cleanDoi = doiOrUrl.replace(/https?:\/\/(dx\.)?doi\.org\//i, '').trim();

    try {
      const crossrefRes = await fetch(`https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`);
      if (crossrefRes.ok) {
        const data = await crossrefRes.json();
        const item = data.message;

        const title = item.title?.[0] || 'Untitled Publication';
        const authors = item.author
          ? item.author.map((a) => `${a.given || ''} ${a.family || ''}`.trim())
          : ['Unknown Author'];
        const year = item.created?.['date-parts']?.[0]?.[0] || new Date().getFullYear();
        const journal = item['container-title']?.[0] || item.publisher || '';

        return res.json({
          title,
          authors,
          year,
          journal,
          doi: cleanDoi,
          url: item.URL || doiOrUrl,
          type: 'article',
        });
      }
    } catch (crossrefErr) {
      console.warn('Crossref lookup error:', crossrefErr.message);
    }

    // Fallback for general URLs or unrecognized DOIs
    res.json({
      title: doiOrUrl.split('/').pop().replace(/[-_]/g, ' ') || 'Web Document',
      authors: ['Online Author'],
      year: new Date().getFullYear(),
      journal: 'Web Resource',
      doi: cleanDoi,
      url: doiOrUrl,
      type: 'website',
    });
  } catch (error) {
    res.status(500).json({ message: 'Error looking up reference metadata', error: error.message });
  }
};

export const updateReference = async (req, res) => {
  try {
    const reference = await Reference.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      { new: true }
    );
    if (!reference) return res.status(404).json({ message: 'Reference not found' });
    res.json(reference);
  } catch (error) {
    res.status(400).json({ message: 'Error updating reference', error: error.message });
  }
};

export const deleteReference = async (req, res) => {
  try {
    const reference = await Reference.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!reference) return res.status(404).json({ message: 'Reference not found' });
    res.json({ message: 'Reference deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting reference', error: error.message });
  }
};

export const generateBibliography = async (req, res) => {
  try {
    const filter = { user: req.user._id };
    if (req.query.project) filter.project = req.query.project;

    const references = await Reference.find(filter);
    const style = req.query.style || 'APA';

    const formattedList = references.map((ref, idx) => ({
      _id: ref._id,
      title: ref.title,
      type: ref.type,
      doi: ref.doi,
      formattedText: formatCitation(ref, style, idx + 1),
      inTextCitation: formatInTextCitation(ref, style, idx + 1),
    }));

    res.json(formattedList);
  } catch (error) {
    res.status(500).json({ message: 'Error generating bibliography', error: error.message });
  }
};
