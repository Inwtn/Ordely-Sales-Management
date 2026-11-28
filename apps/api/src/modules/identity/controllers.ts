import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  type AuthOptionsDto,
  type InvitationInput,
  type InvitationTokenInput,
  type MemberRoleInput,
  type OrganizationInput,
  type SwitchOrganizationInput,
  invitationInputSchema,
  invitationTokenSchema,
  memberRoleSchema,
  organizationInputSchema,
  switchOrganizationSchema,
} from '@ordely/contracts';
import { ENV, type Env } from '../../infrastructure/env.js';
import { ZodPipe } from '../../infrastructure/zod.pipe.js';
import { type AuthenticatedSession, CurrentSession, NoTenant, Public, Roles } from './access.js';
import { AccountService } from './account.service.js';
import { InvitationsService } from './invitations.service.js';
import { MembersService } from './members.service.js';
import { OrganizationService } from './organization.service.js';

/** Um identificador malformado é tratado como inexistente. */
const resourceId = new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException() });

@Controller('auth-options')
export class AuthOptionsController {
  constructor(@Inject(ENV) private readonly env: Env) {}

  @Get()
  @Public()
  options(): AuthOptionsDto {
    return { google: Boolean(this.env.GOOGLE_CLIENT_ID) };
  }
}

@Controller()
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Get('me')
  @NoTenant()
  me(@CurrentSession() session: AuthenticatedSession) {
    return this.account.me(session);
  }

  @Post('organizations')
  @NoTenant()
  createOrganization(
    @CurrentSession() session: AuthenticatedSession,
    @Body(new ZodPipe(organizationInputSchema)) input: OrganizationInput,
  ) {
    return this.account.createOrganization(session, input);
  }

  @Post('session/organization')
  @NoTenant()
  @HttpCode(HttpStatus.NO_CONTENT)
  switchOrganization(
    @CurrentSession() session: AuthenticatedSession,
    @Body(new ZodPipe(switchOrganizationSchema)) input: SwitchOrganizationInput,
  ) {
    return this.account.switchOrganization(session, input.organizationId);
  }
}

@Controller('organizations/current')
export class OrganizationController {
  constructor(private readonly organization: OrganizationService) {}

  @Get()
  current() {
    return this.organization.current();
  }

  @Patch()
  @Roles('owner')
  update(@Body(new ZodPipe(organizationInputSchema)) input: OrganizationInput) {
    return this.organization.update(input);
  }
}

@Controller('members')
@Roles('owner')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list() {
    return this.members.list();
  }

  @Patch(':membershipId')
  @HttpCode(HttpStatus.NO_CONTENT)
  changeRole(
    @Param('membershipId', resourceId) id: string,
    @Body(new ZodPipe(memberRoleSchema)) input: MemberRoleInput,
  ) {
    return this.members.changeRole(id, input.role);
  }

  @Delete(':membershipId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('membershipId', resourceId) id: string) {
    return this.members.remove(id);
  }
}

@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Get()
  @Roles('owner')
  list() {
    return this.invitations.list();
  }

  @Post()
  @Roles('owner')
  invite(@Body(new ZodPipe(invitationInputSchema)) input: InvitationInput) {
    return this.invitations.invite(input);
  }

  @Delete(':invitationId')
  @Roles('owner')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(@Param('invitationId', resourceId) id: string) {
    return this.invitations.revoke(id);
  }

  @Post('preview')
  @Public()
  @HttpCode(HttpStatus.OK)
  preview(@Body(new ZodPipe(invitationTokenSchema)) input: InvitationTokenInput) {
    return this.invitations.preview(input.token);
  }

  @Post('accept')
  @NoTenant()
  @HttpCode(HttpStatus.NO_CONTENT)
  accept(
    @CurrentSession() session: AuthenticatedSession,
    @Body(new ZodPipe(invitationTokenSchema)) input: InvitationTokenInput,
  ) {
    return this.invitations.accept(session, input.token);
  }
}
