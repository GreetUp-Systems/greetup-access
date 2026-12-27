"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  createCustomer,
  getCustomerAttempt,
  type IdDocumentType,
  type ProofOfAddressType,
} from "../../../_lib/api/onboarding";
import type { KycStatus } from "../../../_lib/api/producer";
import type { CepAddress } from "../../../_lib/producer/cep";
import { keyFor, type RequestKey } from "../../../_lib/producer/idempotency";
import {
  type AddressFields,
  customerInput,
  dataPassosDone,
  type DocumentSlot,
  emptyForm,
  formFromDraft,
  type PersonalFields,
  type ProfileFields,
  type ReceivingForm,
} from "../../../_lib/producer/receiving-data";
import { type SubmissionProblem, submissionProblem } from "../../../_lib/producer/receiving-errors";
import {
  type FormPasso,
  type ReceivingProgress,
  receivingRoot,
  type ReceivingStage,
  receivingStage,
} from "../../../_lib/producer/receiving-flow";
import {
  clearAcceptedTerms,
  readAcceptedTerms,
  storeAcceptedTerms,
} from "../../../_lib/producer/terms";
import { useSession } from "../../../_lib/session";
import { useProducer } from "../ProducerContext";
import { useFlowTrail } from "./useFlowTrail";
import { emptyRow, type FileRow, useOnboardingFiles } from "./useOnboardingFiles";

/** The previous attempt's data for a new one (R2): not asked, on its way, filled, or unavailable. */
export type DraftState = "none" | "loading" | "loaded" | "failed";

/** What ViaCEP said about the CEP typed, kept while the producer goes back and forth. */
export type CepState = "none" | "found" | "not_found";

export interface Submission {
  sending: boolean;
  problem: SubmissionProblem | null;
}

interface ReceivingContextValue {
  stage: ReceivingStage;
  progress: ReceivingProgress;
  form: ReceivingForm;
  /** The producer went on from this passo of Seus dados, which now counts as done. */
  confirmData: (passo: number) => void;
  setPersonal: (field: keyof PersonalFields, value: string) => void;
  setPhone: (value: string) => void;
  setAddress: (fields: Partial<AddressFields>) => void;
  setProfile: (fields: Partial<ProfileFields>) => void;
  /** Fills the address from ViaCEP: the street when it has one, the city and the UF. */
  fillAddress: (address: CepAddress) => void;
  /** The street, number, city and UF are on the screen (after the CEP, or from the draft). */
  addressOpen: boolean;
  openAddress: () => void;
  cep: CepState;
  setCep: (state: CepState) => void;
  draft: DraftState;
  documentType: IdDocumentType | null;
  /** Another document starts over: its number and its sides are asked again. */
  chooseDocument: (type: IdDocumentType) => void;
  setDocumentNumber: (value: string) => void;
  setProofType: (type: ProofOfAddressType) => void;
  rows: Record<DocumentSlot, FileRow>;
  /** Checks the file chosen for a row and sends it to BlindPay through the API. */
  chooseFile: (slot: DocumentSlot, file: File) => void;
  /** Where a correction opened in Confira e envie ends; null out of one (F13). */
  correctingTo: FormPasso | null;
  setCorrectingTo: (passo: FormPasso | null) => void;
  /** Termos · Sem aceite: the producer came back from BlindPay without accepting. */
  termsNotAccepted: boolean;
  setTermsNotAccepted: (value: boolean) => void;
  acceptTerms: (tosId: string) => void;
  submission: Submission;
  /** "Enviar para verificação"; the same data and files send the same request again. */
  submit: () => Promise<void>;
  clearSubmissionProblem: () => void;
  /** What has just been sent, while its scene is on (F14). */
  justSent: "verification" | "answer" | null;
  setJustSent: (sent: "verification" | "answer" | null) => void;
  /** Goes to an address of the flow, forward or back to a question already answered. */
  go: (href: string) => void;
  /** Goes back to the passo before, or takes this entry's place when the page opened here. */
  back: (href: string) => void;
  /** The screen of this address is on. */
  arrived: (href: string) => void;
}

const ReceivingContext = createContext<ReceivingContextValue | null>(null);

/** The Recebimento's configuration, inside its layout. */
export function useReceiving(): ReceivingContextValue {
  const context = useContext(ReceivingContext);
  if (context === null) {
    throw new Error("useReceiving must be used inside the Recebimento's layout.");
  }
  return context;
}

const isEmptyForm = (form: ReceivingForm): boolean =>
  JSON.stringify(form) === JSON.stringify(emptyForm);

/**
 * The configuration of the Recebimento (SPEC-015 §6, R2, R10), kept in the memory of the page at
 * the Recebimento's layout, so the passos share it and the browser's back never loses what was
 * typed. Only the accepted terms go to the tab's storage, to survive BlindPay's page. A reload
 * starts over; the submission empties it.
 */
export function ReceivingProvider({ children }: { children: ReactNode }) {
  const { producer, reloadProducer } = useProducer();
  const { getToken } = useSession();
  const router = useRouter();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const producerId = producer.id;
  const status = producer.compliance.status;

  const [tosId, setTosId] = useState<string | null>(() => readAcceptedTerms(producerId));
  const [termsNotAccepted, setTermsNotAccepted] = useState(false);
  const [form, setForm] = useState<ReceivingForm>(emptyForm);
  // The last passo of Seus dados the producer went on from with "Continuar".
  const [dataConfirmed, setDataConfirmed] = useState(0);
  const [addressOpen, setAddressOpen] = useState(false);
  const [cep, setCep] = useState<CepState>("none");
  const [draft, setDraft] = useState<DraftState>("none");
  const [documentType, setDocumentType] = useState<IdDocumentType | null>(null);
  const { rows: sentRows, files, choose, drop, clear: clearFiles } = useOnboardingFiles();
  const [correctingTo, setCorrectingTo] = useState<FormPasso | null>(null);
  const [justSent, setJustSent] = useState<"verification" | "answer" | null>(null);
  const { go, back, arrived, forget } = useFlowTrail();
  const [submission, setSubmission] = useState<Submission>({ sending: false, problem: null });
  const [submittedFrom, setSubmittedFrom] = useState<{ status: KycStatus | null } | null>(null);
  // Not state: they change what is sent, never what is shown.
  const submissionKey = useRef<RequestKey | null>(null);

  // A verification sent elsewhere (another tab, a retried request) used the acceptance.
  useEffect(() => {
    if (status !== null && status !== "rejected") {
      clearAcceptedTerms(producerId);
      setTosId(null);
    }
  }, [status, producerId]);

  const termsAccepted = tosId !== null;
  const stage = useMemo(
    () => receivingStage(producer, { termsAccepted, submittedFrom }),
    [producer, termsAccepted, submittedFrom],
  );

  // The new attempt opens Seus dados with the refused attempt's data, read once (R2).
  const draftAsked = useRef(false);
  const wantsDraft = stage.configuring && stage.retry && draft === "none";
  useEffect(() => {
    if (!wantsDraft || draftAsked.current) {
      return;
    }
    draftAsked.current = true;
    setDraft("loading");
    void (async () => {
      try {
        const attempt = await getCustomerAttempt(await tokenRef.current());
        const drafted = formFromDraft(attempt.draft);
        // Never over what the producer already typed.
        setForm((current) => (isEmptyForm(current) ? drafted.form : current));
        if (drafted.form.address.street !== "" || drafted.form.address.city !== "") {
          setAddressOpen(true);
        }
        setDocumentType((current) => current ?? drafted.documentType);
        setDraft("loaded");
      } catch {
        setDraft("failed");
      }
    })();
  }, [wantsDraft]);

  const progress = useMemo<ReceivingProgress>(
    () => ({
      termsAccepted,
      // A passo counts once it is right and the producer went on from it: the previous attempt's
      // data comes back filled, but the new attempt still goes through each passo (R2).
      dataDone: Math.min(dataPassosDone(form), dataConfirmed),
      documentType,
      documentNumbered: form.documentNumber.trim() !== "",
      sent: {
        front: files.front !== undefined,
        back: files.back !== undefined,
        selfie: files.selfie !== undefined,
        proof: files.proof !== undefined && form.proofType !== "",
      },
    }),
    [termsAccepted, form, dataConfirmed, documentType, files],
  );

  const confirmData = useCallback((passo: number) => {
    setDataConfirmed((current) => Math.max(current, passo));
  }, []);

  const setPersonal = useCallback((field: keyof PersonalFields, value: string) => {
    setForm((current) => ({ ...current, personal: { ...current.personal, [field]: value } }));
  }, []);
  const setPhone = useCallback((phone: string) => {
    setForm((current) => ({ ...current, phone }));
  }, []);
  const setAddress = useCallback((fields: Partial<AddressFields>) => {
    setForm((current) => ({ ...current, address: { ...current.address, ...fields } }));
  }, []);
  const setProfile = useCallback((fields: Partial<ProfileFields>) => {
    setForm((current) => ({ ...current, profile: { ...current.profile, ...fields } }));
  }, []);
  const setDocumentNumber = useCallback((documentNumber: string) => {
    setForm((current) => ({ ...current, documentNumber }));
  }, []);
  const setProofType = useCallback((proofType: ProofOfAddressType) => {
    setForm((current) => ({ ...current, proofType }));
  }, []);
  const fillAddress = useCallback((found: CepAddress) => {
    setForm((current) => ({
      ...current,
      address: {
        ...current.address,
        street: found.street ?? current.address.street,
        city: found.city,
        uf: found.uf,
      },
    }));
  }, []);
  const openAddress = useCallback(() => setAddressOpen(true), []);

  const chooseDocument = useCallback(
    (type: IdDocumentType) => {
      if (type === documentType) {
        return;
      }
      setDocumentType(type);
      // The number and the sides belong to the document: another one asks for them again; the selfie
      // and the proof of address stay.
      setForm((current) => ({ ...current, documentNumber: "" }));
      drop(["front", "back"]);
    },
    [documentType, drop],
  );

  const chooseFile = useCallback(
    (slot: DocumentSlot, file: File) =>
      choose(slot, file, slot === "selfie" ? "selfie" : "document"),
    [choose],
  );
  const rows = useMemo<Record<DocumentSlot, FileRow>>(
    () => ({
      front: sentRows.front ?? emptyRow,
      back: sentRows.back ?? emptyRow,
      selfie: sentRows.selfie ?? emptyRow,
      proof: sentRows.proof ?? emptyRow,
    }),
    [sentRows],
  );

  const acceptTerms = useCallback(
    (id: string) => {
      storeAcceptedTerms(producerId, id);
      setTosId(id);
      setTermsNotAccepted(false);
    },
    [producerId],
  );

  const submit = useCallback(async () => {
    if (tosId === null || documentType === null) {
      return;
    }
    const input = customerInput({ form, tosId, documentType, files });
    if (input === null) {
      return;
    }
    // "Tentar de novo" repeats this very request; other data or files make another one.
    const request = keyFor(submissionKey.current, JSON.stringify(input));
    submissionKey.current = request;
    setSubmission({ sending: true, problem: null });
    try {
      await createCustomer(await tokenRef.current(), input, request.key);
    } catch (error) {
      setSubmission({ sending: false, problem: submissionProblem(error) });
      return;
    }
    // Sent: the acceptance is used and nothing typed stays in the page.
    clearAcceptedTerms(producerId);
    setSubmittedFrom({ status });
    setTosId(null);
    setForm(emptyForm);
    setDataConfirmed(0);
    setAddressOpen(false);
    setCep("none");
    setDocumentType(null);
    clearFiles();
    setCorrectingTo(null);
    submissionKey.current = null;
    setSubmission({ sending: false, problem: null });
    setJustSent("verification");
    forget();
    router.replace(receivingRoot);
    void reloadProducer();
  }, [
    tosId,
    documentType,
    form,
    files,
    producerId,
    status,
    router,
    reloadProducer,
    clearFiles,
    forget,
  ]);

  const clearSubmissionProblem = useCallback(
    () => setSubmission((current) => ({ ...current, problem: null })),
    [],
  );

  const value = useMemo<ReceivingContextValue>(
    () => ({
      stage,
      progress,
      form,
      confirmData,
      setPersonal,
      setPhone,
      setAddress,
      setProfile,
      fillAddress,
      addressOpen,
      openAddress,
      cep,
      setCep,
      draft,
      documentType,
      chooseDocument,
      setDocumentNumber,
      setProofType,
      rows,
      chooseFile,
      correctingTo,
      setCorrectingTo,
      termsNotAccepted,
      setTermsNotAccepted,
      acceptTerms,
      submission,
      submit,
      clearSubmissionProblem,
      justSent,
      setJustSent,
      go,
      back,
      arrived,
    }),
    [
      stage,
      progress,
      form,
      confirmData,
      setPersonal,
      setPhone,
      setAddress,
      setProfile,
      fillAddress,
      addressOpen,
      openAddress,
      cep,
      draft,
      documentType,
      chooseDocument,
      setDocumentNumber,
      setProofType,
      rows,
      chooseFile,
      correctingTo,
      termsNotAccepted,
      acceptTerms,
      submission,
      submit,
      clearSubmissionProblem,
      justSent,
      go,
      back,
      arrived,
    ],
  );

  return <ReceivingContext.Provider value={value}>{children}</ReceivingContext.Provider>;
}
