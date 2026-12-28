import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { csrfInterceptor } from './csrf.interceptor';

describe('csrfInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  const identityUrl = `${environment.apiBaseUrl}/panel/identity/login`;
  const shopUrl = `${environment.apiBaseUrl}/panel/shop`;
  const foreignUrls = [
    `${environment.apiBaseUrl}/panel/catalog/products`,
    `${environment.apiBaseUrl}/panel/categories`,
    `${environment.apiBaseUrl}/panel/analytics/summary`,
    `${environment.apiBaseUrl}/panel/notifications`,
  ];

  function clearCookies(): void {
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.split('=')[0]?.trim();
      if (name) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
      }
    }
  }

  beforeEach(() => {
    clearCookies();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([csrfInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    clearCookies();
  });

  it('adds the decoded header to unsafe identity requests', () => {
    document.cookie = 'other=value; path=/';
    document.cookie = 'XSRF-TOKEN=token%2Bvalue%3D%3D; path=/';

    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      http.request(method, identityUrl, { body: {} }).subscribe();

      const request = httpTesting.expectOne(identityUrl);
      expect(request.request.method).toBe(method);
      expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('token+value==');
      request.flush(null);
    }
  });

  it('does not add the header to safe identity requests', () => {
    document.cookie = 'XSRF-TOKEN=token; path=/';

    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      http.request(method, identityUrl).subscribe();

      const request = httpTesting.expectOne(identityUrl);
      expect(request.request.headers.has('X-XSRF-TOKEN')).toBe(false);
      request.flush(null);
    }
  });

  it('adds the decoded header to unsafe shop requests', () => {
    document.cookie = 'XSRF-TOKEN=token%2Bvalue%3D%3D; path=/';

    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      http.request(method, shopUrl, { body: {} }).subscribe();

      const request = httpTesting.expectOne(shopUrl);
      expect(request.request.method).toBe(method);
      expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('token+value==');
      request.flush(null);
    }
  });

  it('does not add the header to safe shop requests', () => {
    document.cookie = 'XSRF-TOKEN=token; path=/';

    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      http.request(method, shopUrl).subscribe();

      const request = httpTesting.expectOne(shopUrl);
      expect(request.request.headers.has('X-XSRF-TOKEN')).toBe(false);
      request.flush(null);
    }
  });

  it('does not add the header to mutating requests outside the protected boundaries', () => {
    document.cookie = 'XSRF-TOKEN=token; path=/';

    for (const url of foreignUrls) {
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
        http.request(method, url, { body: {} }).subscribe();

        const request = httpTesting.expectOne(url);
        expect(request.request.headers.has('X-XSRF-TOKEN')).toBe(false);
        request.flush({});
      }
    }
  });

  it('omits the header when the cookie is missing', () => {
    http.post(identityUrl, {}).subscribe();

    const request = httpTesting.expectOne(identityUrl);
    expect(request.request.headers.has('X-XSRF-TOKEN')).toBe(false);
    request.flush(null);
  });

  it('omits the header when the cookie value cannot be decoded', () => {
    document.cookie = 'XSRF-TOKEN=%E0%A4%A; path=/';

    http.post(identityUrl, {}).subscribe();

    const request = httpTesting.expectOne(identityUrl);
    expect(request.request.headers.has('X-XSRF-TOKEN')).toBe(false);
    request.flush(null);
  });
});
