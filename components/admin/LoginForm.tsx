"use client";

import { LogIn } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { login, type LoginState } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusMessage } from "./AdminUi";

const initial: LoginState = { error: null };

export function LoginForm() {
  const next = useSearchParams().get("next") ?? "/admin";
  const [state, action, pending] = useActionState(login, initial);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Panel administratora</CardTitle>
        <CardDescription>Wpisz hasło, aby dodawać i planować zagadki.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          <input type="hidden" name="next" value={next} />
          <div className="space-y-2">
            <Label htmlFor="password">Hasło</Label>
            <Input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
          </div>
          {state.error && <StatusMessage kind="error">{state.error}</StatusMessage>}
          <Button type="submit" className="w-full" disabled={pending}>
            <LogIn />
            {pending ? "Sprawdzam" : "Zaloguj się"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
