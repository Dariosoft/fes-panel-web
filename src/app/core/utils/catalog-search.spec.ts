import { convertToParamMap } from '@angular/router';
import { buildCatalogQueryParams, readCatalogSearch } from './catalog-search';

describe('catalog search', () => {
  it('uses defaults when pagination params are missing', () => {
    expect(readCatalogSearch(convertToParamMap({}))).toEqual({
      name: '',
      page: 1,
      size: 24,
      shouldCanonicalizeSearch: false,
    });
  });

  it('reads name, page and size from the URL', () => {
    expect(
      readCatalogSearch(convertToParamMap({ name: ' mate ', page: '3', size: '48' })),
    ).toEqual({
      name: 'mate',
      page: 3,
      size: 48,
      shouldCanonicalizeSearch: false,
    });
  });

  it('normalizes invalid pagination values and asks for canonicalization', () => {
    expect(readCatalogSearch(convertToParamMap({ page: 'abc', size: '500' }))).toEqual({
      name: '',
      page: 1,
      size: 24,
      shouldCanonicalizeSearch: true,
    });
  });

  it('keeps valid page while normalizing invalid size', () => {
    expect(readCatalogSearch(convertToParamMap({ page: '2', size: '0' }))).toEqual({
      name: '',
      page: 2,
      size: 24,
      shouldCanonicalizeSearch: true,
    });
  });

  it('builds only non-default query params while always including page', () => {
    expect(buildCatalogQueryParams({ name: '', page: 1, size: 24 })).toEqual({
      name: null,
      page: 1,
      size: null,
    });
    expect(buildCatalogQueryParams({ name: 'mate', page: 2, size: 48 })).toEqual({
      name: 'mate',
      page: 2,
      size: 48,
    });
  });
});
