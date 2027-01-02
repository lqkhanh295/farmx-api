import { Global, Module } from '@nestjs/common';
import { IdentifierGeneratorService } from './identifier-generator.service.js';

@Global()
@Module({
  providers: [IdentifierGeneratorService],
  exports: [IdentifierGeneratorService],
})
export class IdentifiersModule {}
