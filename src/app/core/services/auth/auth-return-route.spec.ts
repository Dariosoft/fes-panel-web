import { TestBed } from '@angular/core/testing';
import { AuthReturnRoute } from './auth-return-route';

describe('AuthReturnRoute', () => {
  let route: AuthReturnRoute;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    route = TestBed.inject(AuthReturnRoute);
  });

  it('falls back to the panel root when no route was remembered', () => {
    expect(route.current()).toBe('/');
  });

  it('remembers a safe relative route and replaces it with the latest one', () => {
    route.remember('/catalog?page=2');
    expect(route.current()).toBe('/catalog?page=2');

    route.remember('/shop');
    expect(route.current()).toBe('/shop');
  });

  it('ignores unsafe routes keeping the previous safe route', () => {
    route.remember('/categories');

    route.remember('//evil.example');
    route.remember('https://evil.example/path');
    route.remember('relative');

    expect(route.current()).toBe('/categories');
  });

  it('keeps the route only in memory without browser persistence', () => {
    const localStorageSetItem = vi.spyOn(Storage.prototype, 'setItem');

    try {
      route.remember('/catalog');
      route.remember('//evil.example');

      expect(route.current()).toBe('/catalog');
      expect(localStorageSetItem).not.toHaveBeenCalled();
      expect(localStorage.length).toBe(0);
      expect(sessionStorage.length).toBe(0);
      expect(document.cookie).toBe('');
    } finally {
      localStorageSetItem.mockRestore();
    }
  });
});
