import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Req,
  StreamableFile,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  type AuthOptionsDto,
  type EmailSenderInput,
  type InvitationInput,
  type InvitationTokenInput,
  type MemberUpdateInput,
  type OrganizationChanges,
  type OrganizationInput,
  type SwitchOrganizationInput,
  invitationInputSchema,
  invitationTokenSchema,
  emailSenderInputSchema,
  memberUpdateSchema,
  organizationInputSchema,
  organizationUpdateSchema,
  switchOrganizationSchema,
} from '@ordely/contracts';
import { ENV, type Env } from '../../infrastructure/env.js';
import { resourceId } from '../../infrastructure/resource-id.js';
import { ZodPipe } from '../../infrastructure/zod.pipe.js';
import { type AuthenticatedSession, CurrentSession, NoTenant, Public, Requires } from './access.js';
import { AccountService } from './account.service.js';
import { DataExportService } from './data-export.service.js';
import { EmailSenderService } from './email-sender.service.js';
import { InvitationsService } from './invitations.service.js';
import { MembersService } from './members.service.js';
import { LimitRequests } from './request-limit.js';
import { OrganizationService } from './organization.service.js';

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

  /** Excluir a própria conta: manda o link de confirmação ao e-mail. */
  @Post('account/deletion')
  @NoTenant()
  @HttpCode(HttpStatus.ACCEPTED)
  requestDeletion(@CurrentSession() session: AuthenticatedSession, @Req() request: Request) {
    return this.account.requestDeletion(session, request.headers);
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
  constructor(
    private readonly organization: OrganizationService,
    private readonly sender: EmailSenderService,
    private readonly dataExport: DataExportService,
  ) {}

  /** Exportar os dados fica disponível mesmo com a assinatura vencida. */
  @Get('export')
  @Requires('organization.own')
  // A exportação lê todas as tabelas da loja: poucas por hora bastam.
  @LimitRequests({ bucket: 'organization-export', max: 5, windowSeconds: 3600, by: 'user' })
  async exportData(): Promise<StreamableFile> {
    const { filename, json } = await this.dataExport.export();
    return new StreamableFile(Buffer.from(json), {
      type: 'application/json',
      disposition: `attachment; filename="${filename}"`,
    });
  }

  // A senha de app dá acesso à caixa de e-mail: só o proprietário mexe nela.
  @Get('email-sender')
  @Requires('organization.own')
  emailSender() {
    return this.sender.current();
  }

  @Put('email-sender')
  @Requires('organization.own')
  connectEmail(@Body(new ZodPipe(emailSenderInputSchema)) input: EmailSenderInput) {
    return this.sender.connect(input);
  }

  @Delete('email-sender')
  @Requires('organization.own')
  @HttpCode(HttpStatus.NO_CONTENT)
  disconnectEmail() {
    return this.sender.disconnect();
  }

  @Get()
  @Requires('sales.read')
  current() {
    return this.organization.current();
  }

  @Patch()
  @Requires('store.manage')
  update(@Body(new ZodPipe(organizationUpdateSchema)) input: OrganizationChanges) {
    return this.organization.update(input);
  }

  @Get('logo')
  @Requires('sales.read')
  async logo(): Promise<StreamableFile> {
    const { contentType, data } = await this.organization.logo();
    return new StreamableFile(data, { type: contentType });
  }

  @Put('logo')
  @Requires('store.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  saveLogo(@Body() body: unknown) {
    return this.organization.saveLogo(body);
  }

  @Delete('logo')
  @Requires('store.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeLogo() {
    return this.organization.removeLogo();
  }
}

@Controller('members')
@Requires('team.manage')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list() {
    return this.members.list();
  }

  @Patch(':membershipId')
  @HttpCode(HttpStatus.NO_CONTENT)
  update(
    @Param('membershipId', resourceId) id: string,
    @Body(new ZodPipe(memberUpdateSchema)) input: MemberUpdateInput,
  ) {
    return 'role' in input
      ? this.members.changeRole(id, input.role)
      : this.members.setActive(id, input.active);
  }
}

@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Get()
  @Requires('team.manage')
  list() {
    return this.invitations.list();
  }

  @Post()
  @Requires('team.manage')
  invite(@Body(new ZodPipe(invitationInputSchema)) input: InvitationInput) {
    return this.invitations.invite(input);
  }

  @Delete(':invitationId')
  @Requires('team.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(@Param('invitationId', resourceId) id: string) {
    return this.invitations.revoke(id);
  }

  @Post('preview')
  @Public()
  @LimitRequests({ bucket: 'invitation-preview', max: 20, windowSeconds: 60 })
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
