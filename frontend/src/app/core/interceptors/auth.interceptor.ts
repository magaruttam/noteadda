import { HttpInterceptorFn } from '@angular/common/http';
import { API_CONFIG } from '../config/api.config';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_CONFIG.baseUrl)) {
    return next(req);
  }

  return next(
    req.clone({
      withCredentials: true,
    }),
  );
};
