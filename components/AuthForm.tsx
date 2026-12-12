"use client";

import Link from "next/link";
import { useActionState } from "react";
import { googleLoginAction, loginAction, registerAction, type AuthFormState } from "@/app/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export function AuthForm({
  mode,
  next,
  googleEnabled,
  oauthError,
}: {
  mode: "login" | "register";
  next: string;
  googleEnabled: boolean;
  oauthError: boolean;
}) {
  const isLogin = mode === "login";
  const [state, action, pending] = useActionState<AuthFormState, FormData>(isLogin ? loginAction : registerAction, {});
  const error = state.error ?? (oauthError ? "Google login failed. Try again." : null);
  const nextQs = next !== "/check" ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <Card className="mx-auto max-w-sm [--card-spacing:--spacing(6)]">
      <CardHeader>
        <CardTitle className="text-xl">
          <h1>{isLogin ? "Log in" : "Create an account"}</h1>
        </CardTitle>
        <CardDescription>
          {isLogin ? "Use your email and password." : "You need an account to check images."}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form action={action}>
          <input type="hidden" name="next" value={next} />
          <FieldGroup>
            {!isLogin && (
              <Field>
                <FieldLabel htmlFor="name">Name</FieldLabel>
                <Input id="name" name="name" required maxLength={80} autoComplete="name" defaultValue={state.name} />
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input id="email" name="email" type="email" required autoComplete="email" defaultValue={state.email} />
            </Field>
            <Field>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Input
                id="password"
                name="password"
                type="password"
                required
                minLength={isLogin ? 1 : 8}
                autoComplete={isLogin ? "current-password" : "new-password"}
              />
              {!isLogin && <FieldDescription>At least 8 characters.</FieldDescription>}
            </Field>
            <Button type="submit" size="lg" disabled={pending}>
              {pending && <Spinner />}
              {isLogin ? "Log in" : "Create account"}
            </Button>
          </FieldGroup>
        </form>

        {googleEnabled && (
          <>
            <FieldSeparator className="my-0 *:data-[slot=field-separator-content]:bg-card">or</FieldSeparator>
            <form action={googleLoginAction}>
              <input type="hidden" name="next" value={next} />
              <Button type="submit" variant="outline" size="lg" className="w-full">
                <GoogleIcon />
                Continue with Google
              </Button>
            </form>
          </>
        )}

        <p className="text-sm text-muted-foreground">
          {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
          <Link
            href={(isLogin ? "/register" : "/login") + nextQs}
            className="text-foreground underline underline-offset-4"
          >
            {isLogin ? "Sign up" : "Log in"}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z" />
      <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.9-6z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}
