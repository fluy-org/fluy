import { Global, Module } from '@nestjs/common';
import { WebPushProvider } from '@/shared/providers/web-push/web-push.provider';
import { PUSH_PROVIDER } from '@/shared/push/contracts';

@Global()
@Module({
  providers: [
    WebPushProvider,
    { provide: PUSH_PROVIDER, useExisting: WebPushProvider },
  ],
  exports: [PUSH_PROVIDER],
})
export class WebPushModule {}
