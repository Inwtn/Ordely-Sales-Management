import { NotFoundException, ParseUUIDPipe } from '@nestjs/common';

/** Um identificador malformado é tratado como inexistente. */
export const resourceId = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException(),
});
