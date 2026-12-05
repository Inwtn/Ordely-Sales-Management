'use client';

import { PASSWORD_MIN_LENGTH } from '@ordely/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { type FormEvent, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { Field, Input } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { type TwoFactorSetup, auth, authErrorMessage } from '@/features/auth/api';
import { FormError } from '@/features/auth/auth-shell';
import { useSession } from '@/features/session/session-gate';
import { ME_KEY } from '@/features/session/use-me';
import { deviceName } from '@/lib/device';
import { formatDate } from '@/lib/format';
import { QueryState, Section } from './section';
import { SettingsHeader } from './settings-header';

const DEVICES_KEY = ['devices'];

export function AccountScreen() {
  return (
    <>
      <SettingsHeader />
      <div className="grid items-start gap-x-8 xl:grid-cols-2">
        <div className="min-w-0">
          <Name />
          <Password />
          <TwoFactor />
        </div>
        <div className="min-w-0">
          <Devices />
          <DeleteAccount />
        </div>
      </div>
    </>
  );
}

function Name() {
  const { me } = useSession();
  const notify = useToast();
  const queryClient = useQueryClient();
  const [name, setName] = useState(me.user.name);
  const [problem, setProblem] = useState<string>();
  const save = useMutation({
    mutationFn: auth.updateName,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ME_KEY });
      notify('Nome atualizado.');
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    const found = !name.trim()
      ? 'Informe seu nome.'
      : name.trim().length > 80
        ? 'Use no máximo 80 caracteres.'
        : undefined;
    setProblem(found);
    if (!found) save.mutate(name.trim());
  }
  return (
    <Section title="Seus dados">
      <form noValidate className="flex flex-col gap-4 pt-1 pb-4" onSubmit={submit}>
        <Field label="Seu nome">
          <Input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="E-mail">
          <Input readOnly value={me.user.email} />
        </Field>
        <FormError message={problem ?? (save.error ? authErrorMessage(save.error) : undefined)} />
        <Button
          type="submit"
          className="self-start"
          disabled={save.isPending || name.trim() === me.user.name}
        >
          Salvar nome
        </Button>
      </form>
    </Section>
  );
}

function Password() {
  const notify = useToast();
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [problem, setProblem] = useState<string>();
  const save = useMutation({
    mutationFn: () => auth.changePassword(current, next),
    onSuccess: async () => {
      setCurrent('');
      setNext('');
      await queryClient.invalidateQueries({ queryKey: DEVICES_KEY });
      notify('Senha trocada. Os outros aparelhos saíram da conta.');
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    const found = !current
      ? 'Informe a senha atual.'
      : next.length < PASSWORD_MIN_LENGTH
        ? `A nova senha precisa de pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`
        : undefined;
    setProblem(found);
    if (!found) save.mutate();
  }
  return (
    <Section title="Senha">
      <form noValidate className="flex flex-col gap-4 pt-1 pb-4" onSubmit={submit}>
        <Field label="Senha atual">
          <Input
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
        </Field>
        <Field label="Nova senha" hint={`Pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`}>
          <Input
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
          />
        </Field>
        <FormError message={problem ?? (save.error ? authErrorMessage(save.error) : undefined)} />
        <Button type="submit" className="self-start" disabled={save.isPending}>
          {save.isPending ? 'Trocando…' : 'Trocar senha'}
        </Button>
      </form>
    </Section>
  );
}

/**
 * Verificação em duas etapas (aplicativo autenticador). Ligar pede a senha e um código do
 * aplicativo; desligar e trocar os códigos de reserva pedem a senha.
 */
function TwoFactor() {
  const { me } = useSession();
  const notify = useToast();
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState<TwoFactorSetup>();
  const [codes, setCodes] = useState<string[]>();
  const [problem, setProblem] = useState<string>();
  const enabled = me.user.twoFactorEnabled;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ME_KEY });

  const start = useMutation({
    mutationFn: () => auth.startTwoFactor(password),
    onSuccess: (result) => {
      setPassword('');
      setSetup(result);
    },
  });
  const confirm = useMutation({
    mutationFn: () => auth.confirmTwoFactor(code),
    onSuccess: async () => {
      setCodes(setup?.backupCodes);
      setSetup(undefined);
      setCode('');
      await refresh();
      notify('Verificação em duas etapas ligada.');
    },
  });
  const disable = useMutation({
    mutationFn: () => auth.disableTwoFactor(password),
    onSuccess: async () => {
      setPassword('');
      setCodes(undefined);
      await refresh();
      notify('Verificação em duas etapas desligada.');
    },
  });
  const renew = useMutation({
    mutationFn: () => auth.newBackupCodes(password),
    onSuccess: (result) => {
      setPassword('');
      setCodes(result);
      notify('Novos códigos de reserva gerados. Os anteriores não valem mais.');
    },
  });
  const failure = [start, confirm, disable, renew].find((mutation) => mutation.error)?.error;
  const busy = [start, confirm, disable, renew].some((mutation) => mutation.isPending);
  const message = problem ?? (failure ? authErrorMessage(failure) : undefined);

  function withPassword(action: () => void) {
    return (event: { preventDefault(): void }) => {
      event.preventDefault();
      const found = password ? undefined : 'Informe sua senha.';
      setProblem(found);
      if (!found) action();
    };
  }

  const passwordField = (
    <Field label="Sua senha">
      <Input
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
    </Field>
  );

  return (
    <Section title="Verificação em duas etapas">
      <div className="flex flex-col gap-4 pt-1 pb-4">
        {codes ? <BackupCodes codes={codes} onDone={() => setCodes(undefined)} /> : null}
        {setup ? (
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const found = code.trim() ? undefined : 'Informe o código do aplicativo.';
              setProblem(found);
              if (!found) confirm.mutate();
            }}
          >
            <p className="text-[14px]">
              No aplicativo autenticador (Google Authenticator, Microsoft Authenticator, 1Password
              ou outro), leia o QR code ou digite a chave. Depois informe o código que aparecer.
            </p>
            <SetupKey uri={setup.totpURI} />
            <Field label="Código do aplicativo">
              <Input
                autoComplete="one-time-code"
                inputMode="numeric"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </Field>
            <FormError message={message} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="primary" disabled={busy}>
                {confirm.isPending ? 'Conferindo…' : 'Confirmar e ligar'}
              </Button>
              <Button
                onClick={() => {
                  setSetup(undefined);
                  setCode('');
                  setProblem(undefined);
                  confirm.reset();
                }}
              >
                Cancelar
              </Button>
            </div>
          </form>
        ) : enabled ? (
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={withPassword(() => renew.mutate())}
          >
            <p className="text-[14px]">
              <span className="font-semibold">Ligada.</span> Entrar com e-mail e senha pede também o
              código do aplicativo autenticador.
            </p>
            {passwordField}
            <FormError message={message} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy}>
                Gerar novos códigos de reserva
              </Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={withPassword(() => disable.mutate())}
              >
                Desligar
              </Button>
            </div>
          </form>
        ) : (
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={withPassword(() => start.mutate())}
          >
            <p className="text-[14px]">
              Além da senha, entrar passa a pedir um código do aplicativo autenticador no celular.
              Quem descobrir sua senha não entra sem ele.
            </p>
            {passwordField}
            <FormError message={message} />
            <Button type="submit" className="self-start" disabled={busy}>
              {start.isPending ? 'Preparando…' : 'Ligar'}
            </Button>
          </form>
        )}
      </div>
    </Section>
  );
}

/** O QR code e a chave para digitar; num celular, o link abre o aplicativo. */
function SetupKey({ uri }: { uri: string }) {
  const [image, setImage] = useState<string>();
  useEffect(() => {
    let current = true;
    void QRCode.toDataURL(uri, { margin: 1, width: 176 }).then((url) => {
      if (current) setImage(url);
    });
    return () => {
      current = false;
    };
  }, [uri]);
  const key = new URL(uri).searchParams.get('secret') ?? '';
  return (
    <div className="flex flex-wrap items-center gap-4">
      {image ? (
        // Imagem gerada no navegador (data URL): não passa pelo otimizador.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="QR code para o aplicativo autenticador" width={176} height={176} />
      ) : (
        <div className="size-44 rounded-md bg-surface-subtle" aria-hidden />
      )}
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-[13px] text-text-muted">Chave</span>
        <code className="font-mono text-[14px] break-words">{key.match(/.{1,4}/g)?.join(' ')}</code>
        <a href={uri} className="py-2 text-[13px] font-semibold text-accent-text">
          Abrir no aplicativo deste aparelho
        </a>
      </div>
    </div>
  );
}

/** Mostrados uma vez só: cada código entra uma vez, se o celular não estiver à mão. */
function BackupCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-md border border-warning p-3">
      <p className="text-[14px]">
        <span className="font-semibold">Guarde estes códigos de reserva.</span> Cada um entra uma
        vez, se você perder o celular. Eles não aparecem de novo.
      </p>
      <ul className="grid grid-cols-2 gap-1 font-mono text-[14px]">
        {codes.map((value) => (
          <li key={value}>{value}</li>
        ))}
      </ul>
      <Button className="self-start" onClick={onDone}>
        Já guardei
      </Button>
    </div>
  );
}

function Devices() {
  const notify = useToast();
  const ask = useConfirm();
  const queryClient = useQueryClient();
  const devices = useQuery({ queryKey: DEVICES_KEY, queryFn: auth.devices, staleTime: 0 });
  const here = useQuery({ queryKey: ['current-device'], queryFn: auth.currentDevice });
  const refresh = () => queryClient.invalidateQueries({ queryKey: DEVICES_KEY });
  const end = useMutation({
    mutationFn: auth.endDevice,
    onSuccess: async () => {
      await refresh();
      notify('Aparelho desconectado.');
    },
    onError: (error) => notify(authErrorMessage(error), 'error'),
  });
  const endOthers = useMutation({
    mutationFn: auth.endOtherDevices,
    onSuccess: async () => {
      await refresh();
      notify('Os outros aparelhos saíram da conta.');
    },
    onError: (error) => notify(authErrorMessage(error), 'error'),
  });
  const token = here.data?.session.token;
  // Este aparelho primeiro; depois os usados há menos tempo.
  const sorted = devices.data?.toSorted(
    (a, b) =>
      Number(b.token === token) - Number(a.token === token) ||
      b.updatedAt.getTime() - a.updatedAt.getTime(),
  );

  return (
    <Section title="Aparelhos conectados" count={sorted?.length}>
      {sorted && token ? (
        <>
          <ul className="divide-y divide-border">
            {sorted.map((device) => (
              <li key={device.token} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {deviceName(device.userAgent)}
                  </span>
                  <span className="block text-xs text-text-muted">
                    {device.token === token
                      ? 'Este aparelho'
                      : `Usado ${formatDate(device.updatedAt, new Date())}`}
                  </span>
                </span>
                {device.token === token ? null : (
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={end.isPending}
                    onClick={() => end.mutate(device.token)}
                  >
                    Desconectar
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {sorted.length > 1 ? (
            <Button
              className="my-3"
              disabled={endOthers.isPending}
              onClick={async () => {
                const sure = await ask({
                  title: 'Sair dos outros aparelhos?',
                  confirm: 'Desconectar os outros',
                });
                if (sure) endOthers.mutate();
              }}
            >
              Desconectar os outros
            </Button>
          ) : null}
        </>
      ) : (
        <QueryState
          error={devices.error ?? here.error}
          onRetry={() => {
            void devices.refetch();
            void here.refetch();
          }}
        />
      )}
    </Section>
  );
}

/** Exclusão da própria conta (LGPD): o pedido manda um link ao e-mail, e só o link apaga. */
function DeleteAccount() {
  const { me } = useSession();
  const ask = useConfirm();
  const request = useMutation({ mutationFn: auth.requestAccountDeletion });
  return (
    <Section title="Excluir conta">
      <div className="flex flex-col gap-3 pt-1 pb-4">
        <p className="text-[14px]">
          Apaga seu nome, e-mail, senha e acessos, e você sai de todas as lojas. Os pedidos e
          pagamentos que você registrou continuam com as lojas.
        </p>
        {request.isSuccess ? (
          <p role="status" className="text-[14px] font-semibold">
            Enviamos um link para {me.user.email}. A conta só é excluída quando você abrir o link
            neste aparelho, em até 1 hora.
          </p>
        ) : (
          <>
            <FormError message={request.error ? authErrorMessage(request.error) : null} />
            <Button
              variant="danger"
              className="self-start"
              disabled={request.isPending}
              onClick={async () => {
                const sure = await ask({
                  title: 'Excluir sua conta?',
                  text: 'Vamos mandar um link ao seu e-mail. Depois de abrir o link, não há como desfazer.',
                  confirm: 'Enviar o link',
                });
                if (sure) request.mutate();
              }}
            >
              Excluir minha conta
            </Button>
          </>
        )}
      </div>
    </Section>
  );
}
