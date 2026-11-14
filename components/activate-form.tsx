"use client";

import { useActionState } from "react";
import { Alert, Input, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { activateTagAction } from "@/app/actions/tags";
import { LUGGAGE_TYPES, LUGGAGE_TYPE_LABEL } from "@/lib/types";

export function ActivateForm() {
  const [state, formAction] = useActionState(activateTagAction, null);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}

      <Input
        label="Activation code"
        name="code"
        placeholder="XXXX-XXXX-XX"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        required
        hint="Printed on the card that came with your tag or on its packaging."
        error={state?.fieldErrors?.code}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Luggage name"
          name="luggageName"
          placeholder="My travel suitcase"
          required
          error={state?.fieldErrors?.luggageName}
        />
        <Select label="Luggage type" name="luggageType" defaultValue="suitcase">
          {LUGGAGE_TYPES.map((type) => (
            <option key={type} value={type}>
              {LUGGAGE_TYPE_LABEL[type]}
            </option>
          ))}
        </Select>
      </div>

      <SubmitButton className="w-full" pendingLabel="Activating…">
        Activate tag
      </SubmitButton>

      <p className="text-[11px] leading-relaxed text-muted">
        Activation codes are single-use. You can edit every detail of your profile after activation.
      </p>
    </form>
  );
}
