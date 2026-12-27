"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import { DocumentField } from "@access/ui/components/document-field";
import { Car, FileText, Globe, IdCard, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";

import type { IdDocumentType } from "../../../_lib/api/onboarding";
import { onboardingFileAccept } from "../../../_lib/producer/onboarding-files";
import {
  dataQuestions,
  type DocumentSlot,
  fieldMessages,
} from "../../../_lib/producer/receiving-data";
import {
  correctionOf,
  documentFileTitle,
  documentsPassos,
  documentsQuestions,
  nextPasso,
  receivingRoot,
  type ReviewTopic,
  stepHref,
} from "../../../_lib/producer/receiving-flow";
import { type Option, proofOfAddressOptions } from "../../../_lib/producer/receiving-options";
import { AnswerField } from "./AnswerField";
import { FormFrame } from "./FormFrame";
import { useReceiving } from "./ReceivingProvider";
import { Registration } from "./Registration";
import { TextField } from "./TextField";
import { useStepRoute } from "./useStepRoute";

/** What every question of Documentos has around it. */
interface QuestionProps {
  frame: {
    href: string;
    stage: string;
    questions: readonly string[];
    current: number;
    onQuestion: (question: number) => void;
    onBack: () => void;
    aside: ReactNode;
  };
  onContinue: () => void;
}

const documentOptions: ReadonlyArray<Option<IdDocumentType>> = [
  { value: "ID_CARD", label: "RG" },
  { value: "DRIVERS", label: "CNH" },
  { value: "PASSPORT", label: "Passaporte" },
];

const documentIcons: Record<IdDocumentType, ReactNode> = {
  ID_CARD: <IdCard aria-hidden />,
  DRIVERS: <Car aria-hidden />,
  PASSPORT: <Globe aria-hidden />,
};

/** What the number is called on each document. */
const numberLabels: Record<IdDocumentType, string> = {
  ID_CARD: "Número do RG",
  DRIVERS: "Número de registro da CNH",
  PASSPORT: "Número do passaporte",
};

/** The formats of a document's file, over the button (R5, R8). */
export const documentFormats = "JPG, PNG ou PDF até 3 MB";

/** 1 Documento: only Brazilian documents, and the number printed on the one chosen (R8, R13). */
function ChooseQuestion({ frame, onContinue }: QuestionProps) {
  const flow = useReceiving();
  const [checked, setChecked] = useState(false);
  const { documentType: type } = flow;
  const numbered = flow.form.documentNumber.trim() !== "";
  return (
    <FormFrame
      {...frame}
      title="Qual documento você vai usar?"
      help="Só documentos brasileiros, dentro da validade."
      action="Continuar"
      onSubmit={() => {
        setChecked(true);
        if (type === null || !numbered) {
          return false;
        }
        onContinue();
        return true;
      }}
    >
      <AnswerField
        id="document-type"
        label="Documento"
        format="tile"
        options={documentOptions}
        icons={documentIcons}
        value={type ?? ""}
        error={checked && type === null ? fieldMessages.option : null}
        onChange={(chosen) => {
          flow.chooseDocument(chosen);
          setChecked(false);
        }}
      />
      {type === null ? null : (
        <div key={type} className="born">
          <TextField
            id="document-number"
            label={numberLabels[type]}
            size="l"
            autoComplete="off"
            maxLength={64}
            value={flow.form.documentNumber}
            error={checked && !numbered ? fieldMessages.required : null}
            onChange={(event) => flow.setDocumentNumber(event.target.value)}
          />
        </div>
      )}
    </FormFrame>
  );
}

/** What "Continuar" says of a file that is not in yet. */
function useMissingFile(slot: DocumentSlot) {
  const { rows } = useReceiving();
  const [checked, setChecked] = useState(false);
  const { state } = rows[slot];
  let missing: string | null = null;
  if (state === "uploading") {
    missing = fieldMessages.uploading;
  } else if (state !== "sent") {
    missing = fieldMessages.file;
  }
  return {
    sent: state === "sent",
    check: () => setChecked(true),
    missing: checked ? missing : null,
  };
}

/** A file of the verification in its frame, as the provider keeps it. */
function DocumentFile({
  type,
  slot,
  missing,
}: {
  type: IdDocumentType;
  slot: DocumentSlot;
  missing: string | null;
}) {
  const flow = useReceiving();
  const row = flow.rows[slot];
  const selfie = slot === "selfie";
  const error = row.error ?? missing;
  return (
    <DocumentField
      // Missing, the frame is in error; while it is on its way, only the words say to wait.
      state={row.state === "empty" && missing !== null ? "error" : row.state}
      shape={selfie || slot === "proof" ? slot : "document"}
      {...(slot === "front" || slot === "back" ? { guide: slot } : {})}
      label={documentFileTitle(type, slot)}
      {...(selfie ? {} : { formats: documentFormats })}
      previewUrl={row.previewUrl}
      fileName={row.fileName}
      progress={row.progress}
      error={error}
      accept={onboardingFileAccept[selfie ? "selfie" : "document"]}
      onFileSelect={(file) => flow.chooseFile(slot, file)}
    />
  );
}

const sideTitles: Record<IdDocumentType, string> = {
  ID_CARD: "A frente do RG",
  DRIVERS: "A frente da CNH",
  PASSPORT: "A página com a foto",
};

/** 2 to 4, the document's sides and the selfie: one picture each. */
function FileQuestion({
  frame,
  onContinue,
  type,
  slot,
}: QuestionProps & { type: IdDocumentType; slot: "front" | "back" | "selfie" }) {
  const file = useMissingFile(slot);
  const titles = {
    front: sideTitles[type],
    back: "Agora, o verso",
    selfie: "Uma selfie sua",
  };
  return (
    <FormFrame
      {...frame}
      title={titles[slot]}
      help={
        slot === "selfie"
          ? "Seu rosto de frente, com boa luz. Só foto, em JPG ou PNG."
          : "Foto nítida, sem reflexo e com o documento inteiro."
      }
      action="Continuar"
      onSubmit={() => {
        file.check();
        if (!file.sent) {
          return false;
        }
        onContinue();
        return true;
      }}
    >
      <DocumentFile type={type} slot={slot} missing={file.missing} />
    </FormFrame>
  );
}

/** 5 Comprovante de endereço: what it is and its file (R13). */
function ProofQuestion({ frame, onContinue, type }: QuestionProps & { type: IdDocumentType }) {
  const flow = useReceiving();
  const file = useMissingFile("proof");
  const [checked, setChecked] = useState(false);
  const { proofType } = flow.form;
  return (
    <FormFrame
      {...frame}
      title="Um comprovante de endereço"
      help="No seu nome, dos últimos 90 dias e com o endereço que você informou."
      action="Continuar"
      onSubmit={() => {
        setChecked(true);
        if (proofType === "") {
          return false;
        }
        file.check();
        if (!file.sent) {
          return false;
        }
        onContinue();
        return true;
      }}
    >
      <AnswerField
        id="proof-type"
        label="Tipo de comprovante"
        format="pill"
        options={proofOfAddressOptions}
        value={proofType}
        error={checked && proofType === "" ? fieldMessages.option : null}
        onChange={flow.setProofType}
      />
      {proofType === "" ? null : (
        <div className="born">
          <DocumentFile type={type} slot="proof" missing={file.missing} />
        </div>
      )}
    </FormFrame>
  );
}

/** A line of Confira e envie: what goes, and the way to correct it. */
function ReviewRow({
  previewUrl,
  icon,
  title,
  detail,
  onCorrect,
}: {
  previewUrl: string | null;
  /** Without a picture of it. */
  icon: ReactNode;
  title: string;
  detail: ReactNode;
  onCorrect: () => void;
}) {
  return (
    <li className="border-t border-border-subtle first:border-t-0">
      <button
        type="button"
        className="review-row flex cursor-pointer items-center gap-4 rounded-md p-3 text-left outline-none hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-border-accent focus-visible:outline-solid"
        onClick={onCorrect}
      >
        <span className="flex h-control-lg w-bar shrink-0 items-center justify-center overflow-hidden rounded-sm bg-bg-subtle [&_svg]:size-icon-md [&_svg]:text-icon-secondary">
          {previewUrl === null ? (
            icon
          ) : (
            <img src={previewUrl} alt="" draggable={false} className="size-full object-cover" />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="line-clamp-2 type-body-m-strong wrap-anywhere text-text-primary">
            {title}
          </span>
          <span className="line-clamp-2 type-body-s wrap-anywhere text-text-secondary">
            {detail}
          </span>
        </span>
        <span className="type-body-m-strong text-text-accent">Corrigir</span>
      </button>
    </li>
  );
}

/** 6 Confira e envie: what goes to the verification in four lines (F13). */
function ReviewQuestion({
  frame,
  type,
}: Omit<QuestionProps, "onContinue"> & { type: IdDocumentType }) {
  const flow = useReceiving();
  const { form, rows, setCorrectingTo } = flow;
  const { personal, address } = form;

  // Here again, the correction is over.
  useEffect(() => setCorrectingTo(null), [setCorrectingTo]);

  const correct = (topic: ReviewTopic) => (): void => {
    const { from, to } = correctionOf(topic, type);
    setCorrectingTo(to);
    flow.go(stepHref(from.step, from.passo));
  };
  const documentName = documentOptions.find((option) => option.value === type)?.label ?? "";
  const proofName =
    proofOfAddressOptions.find((option) => option.value === form.proofType)?.label ?? "";
  return (
    <FormFrame
      {...frame}
      title="Confira e envie"
      help="Toque no que quiser corrigir."
      notice={<SubmissionNotice />}
      action="Enviar para verificação"
      loading={flow.submission.sending}
      note="Ao enviar, você confirma que tem nacionalidade brasileira, que os dados e os documentos são seus e que a conta é para receber pelas suas vendas."
      // After a submission that did not go, the producer has already confirmed it.
      noteOnPhone={flow.submission.problem === null}
      onSubmit={() => {
        void flow.submit();
        return undefined;
      }}
    >
      <ul className="flex flex-col">
        <ReviewRow
          previewUrl={rows.selfie.previewUrl}
          icon={<IdCard aria-hidden />}
          title={`${personal.firstName.trim()} ${personal.lastName.trim()}`}
          detail={
            <>
              <span className="whitespace-nowrap">{personal.cpf}</span> · {personal.birthDate}
            </>
          }
          onCorrect={correct("person")}
        />
        <ReviewRow
          previewUrl={null}
          icon={<MapPin aria-hidden />}
          title={`${address.street.trim()}, ${address.number.trim()}`}
          detail={
            <>
              {address.city.trim()}, {address.uf} ·{" "}
              <span className="whitespace-nowrap">{form.phone}</span>
            </>
          }
          onCorrect={correct("address")}
        />
        <ReviewRow
          previewUrl={rows.front.previewUrl}
          icon={<FileText aria-hidden />}
          title={documentName}
          detail={type === "PASSPORT" ? "Página com a foto" : "Frente e verso"}
          onCorrect={correct("document")}
        />
        <ReviewRow
          previewUrl={rows.proof.previewUrl}
          icon={<FileText aria-hidden />}
          title="Comprovante de endereço"
          detail={proofName}
          onCorrect={correct("proof")}
        />
      </ul>
    </FormFrame>
  );
}

/** The notice of a submission that did not go (SPEC-015 §6), over the lines. */
function SubmissionNotice() {
  const flow = useReceiving();
  switch (flow.submission.problem) {
    case "failed":
      return (
        <Alert
          tone="danger"
          action={
            <Button variant="ghost" size="s" onClick={() => void flow.submit()}>
              Tentar de novo
            </Button>
          }
        >
          <AlertTitle>Não deu para enviar</AlertTitle>
          <AlertDescription>
            Seus arquivos continuam aqui. Tente de novo em instantes.
          </AlertDescription>
        </Alert>
      );
    case "busy":
      return (
        <Alert tone="warning">
          <AlertTitle>Seu envio anterior ainda está em processamento</AlertTitle>
          <AlertDescription>
            Tente de novo em alguns minutos. Seus arquivos continuam aqui.
          </AlertDescription>
        </Alert>
      );
    case "refused":
      return (
        <Alert
          tone="danger"
          action={
            <Button
              variant="ghost"
              size="s"
              onClick={() => {
                flow.clearSubmissionProblem();
                flow.go(stepHref("data"));
              }}
            >
              Revisar dados
            </Button>
          }
        >
          <AlertTitle>A BlindPay não aceitou o envio</AlertTitle>
          <AlertDescription>Confira seus dados e documentos e envie de novo.</AlertDescription>
        </Alert>
      );
    default:
      return null;
  }
}

/**
 * Figma: Documentos, one screen per item (708:22701 to 708:25794; SPEC-015 R10, F12, F13), at
 * `/producer/receiving/documents?passo=N`: choose the document, its front, its back (RG and CNH),
 * the selfie, the proof of address, and check and send. Each file goes to BlindPay as soon as it is chosen.
 */
export function DocumentsScreen() {
  const flow = useReceiving();
  const router = useRouter();
  const route = useStepRoute("documents");

  useEffect(() => router.prefetch(receivingRoot), [router]);

  if (route.passo === null) {
    return null;
  }

  const { passo } = route;
  const type = flow.documentType;
  const kind = documentsPassos(type)[passo - 1] ?? "choose";
  const props: QuestionProps = {
    frame: {
      href: route.href,
      stage: "Documentos",
      questions: documentsQuestions(type),
      current: passo,
      onQuestion: (question) => flow.go(stepHref("documents", question)),
      onBack: () =>
        flow.back(
          passo > 1 ? stepHref("documents", passo - 1) : stepHref("data", dataQuestions.length),
        ),
      aside: <Registration />,
    },
    onContinue: () => {
      const next = nextPasso(
        { step: "documents", passo },
        { type, correctingTo: flow.correctingTo },
      );
      flow.go(stepHref(next.step, next.passo));
    },
  };

  if (kind === "choose" || type === null) {
    return <ChooseQuestion {...props} />;
  }
  if (kind === "review") {
    return <ReviewQuestion {...props} type={type} />;
  }
  return kind === "proof" ? (
    <ProofQuestion {...props} type={type} />
  ) : (
    <FileQuestion key={kind} {...props} type={type} slot={kind} />
  );
}
