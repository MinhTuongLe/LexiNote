import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { translations } from '../i18n/translations';

@Injectable()
export class I18nResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{
      headers?: Record<string, string | string[] | undefined>;
    }>();
    const rawHeader = request.headers?.['accept-language'];
    const acceptLanguage = (
      Array.isArray(rawHeader) ? rawHeader[0] : rawHeader || 'en'
    )
      .split(',')[0]
      .trim()
      .toLowerCase();
    const lang = acceptLanguage.startsWith('vi') ? 'vi' : 'en';
    const currentDict = translations[lang] || translations['en'];

    return next.handle().pipe(
      map((data: unknown) => {
        return this.translateData(data, currentDict);
      }),
    );
  }

  private translateData(
    data: unknown,
    dict: Record<string, string>,
    keyName?: string,
  ): unknown {
    if (typeof data === 'string') {
      const shouldTranslate =
        keyName === 'message' ||
        data.startsWith('error.') ||
        data.startsWith('success.') ||
        data.startsWith('message.');
      return shouldTranslate && dict[data] ? dict[data] : data;
    }
    if (Array.isArray(data)) {
      return data.map((item) => this.translateData(item, dict, keyName));
    }
    if (data !== null && typeof data === 'object') {
      if (
        data instanceof Date ||
        Buffer.isBuffer(data) ||
        ArrayBuffer.isView(data)
      ) {
        return data;
      }
      const proto: unknown = Object.getPrototypeOf(data);
      if (proto !== Object.prototype && proto !== null) {
        return data;
      }

      const source = data as Record<string, unknown>;
      const translatedObj: Record<string, unknown> = {};
      for (const key in source) {
        if (Object.prototype.hasOwnProperty.call(source, key)) {
          translatedObj[key] = this.translateData(source[key], dict, key);
        }
      }
      return translatedObj;
    }
    return data;
  }
}
