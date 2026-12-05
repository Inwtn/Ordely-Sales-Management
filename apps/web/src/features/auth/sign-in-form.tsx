'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { safePath, withReturn } from '@/lib/safe-path';
import { auth, authErrorMessage, needsSecondFactor } from './api';
import { AuthShell, FormError } from './auth-shell';
import { GoogleButton } from './google-button';

const schema = z.object({
  email: z.string().trim().pipe(z.email('Informe um e-mail válido.')),
  password: z.string().min(1, 'Informe sua senha.'),
});

export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const destination = safePath(params.get('voltar'));
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  const [secondStep, setSecondStep] = useState(false);
  const enter = () => {
    queryClient.clear();
    router.replace(destination);
  };
  const signIn = useMutation({
    mutationFn: ({ email, password }: z.output<typeof schema>) =>
      auth.signIn(email, password, destination),
    onSuccess: (response) => {
      if (needsSecondFactor(response)) setSecondStep(true);
      else enter();
    },
  });
  const returnedError = params.get('error');
  const { errors } = form.formState;

  if (secondStep) {
    return (
      <SecondFactor
        onDone={enter}
        onRestart={() => {
          signIn.reset();
          form.resetField('password');
          setSecondStep(false);
        }}
      />
    );
  }

  return (
    <AuthShell title="Entrar" description="Acesse sua conta para continuar.">
      {params.get('conta') === 'excluida' ? (
        <p role="status" className="text-[14px] font-semibold">
          Sua conta foi excluída.
        </p>
      ) : null}
      <FormError
        message={
          returnedError
            ? 'Não foi possível entrar com o Google. Se você já tem conta com este e-mail, entre com a senha.'
            : null
        }
      />
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => signIn.mutate(values))}
      >
        <Field label="E-mail" error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            spellCheck={false}
            aria-invalid={Boolean(errors.email)}
            {...form.register('email')}
          />
        </Field>
        <Field label="Senha" error={errors.password?.message}>
          <Input
            type="password"
            autoComplete="current-password"
            aria-invalid={Boolean(errors.password)}
            {...form.register('password')}
          />
        </Field>
        <FormError message={signIn.error ? authErrorMessage(signIn.error) : null} />
        <Button type="submit" variant="primary" disabled={signIn.isPending}>
          {signIn.isPending ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
      <GoogleButton callbackURL={destination} />
      <p className="flex flex-wrap justify-between gap-2 text-[13px]">
        <Link href="/esqueci-senha" className="py-2 font-semibold text-accent-text">
          Esqueci a senha
        </Link>
        <Link
          href={withReturn('/criar-conta', destination)}
          className="py-2 font-semibold text-accent-text"
        >
          Criar conta
        </Link>
      </p>
    </AuthShell>
  );
}

/** Segundo passo para quem ligou a verificação em duas etapas: o código vale por 10 minutos. */
function SecondFactor({ onDone, onRestart }: { onDone: () => void; onRestart: () => void }) {
  const [backup, setBackup] = useState(false);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string>();
  const verify = useMutation({
    mutationFn: () => auth.verifySecondFactor(code, backup),
    onSuccess: onDone,
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    const found = code.trim() ? undefined : 'Informe o código.';
    setProblem(found);
    if (!found) verify.mutate();
  }
  return (
    <AuthShell
      title="Verificação em duas etapas"
      description={
        backup
          ? 'Use um dos códigos de reserva que você guardou. Cada um vale uma vez.'
          : 'Abra o aplicativo autenticador e digite o código de 6 dígitos da Ordely.'
      }
    >
      <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
        <Field label={backup ? 'Código de reserva' : 'Código do aplicativo'}>
          <Input
            // A chave troca o campo ao alternar o tipo de código, limpando o preenchimento.
            key={backup ? 'backup' : 'totp'}
            autoFocus
            autoComplete="one-time-code"
            inputMode={backup ? 'text' : 'numeric'}
            spellCheck={false}
            value={code}
            aria-invalid={Boolean(problem ?? verify.error)}
            onChange={(event) => setCode(event.target.value)}
          />
        </Field>
        <FormError
          message={problem ?? (verify.error ? authErrorMessage(verify.error) : undefined)}
        />
        <Button type="submit" variant="primary" disabled={verify.isPending}>
          {verify.isPending ? 'Conferindo…' : 'Entrar'}
        </Button>
      </form>
      <p className="flex flex-wrap justify-between gap-2 text-[13px]">
        <button
          type="button"
          className="py-2 font-semibold text-accent-text"
          onClick={() => {
            setBackup(!backup);
            setCode('');
            setProblem(undefined);
            verify.reset();
          }}
        >
          {backup ? 'Usar o aplicativo' : 'Usar um código de reserva'}
        </button>
        <button type="button" className="py-2 font-semibold text-accent-text" onClick={onRestart}>
          Voltar
        </button>
      </p>
    </AuthShell>
  );
}
