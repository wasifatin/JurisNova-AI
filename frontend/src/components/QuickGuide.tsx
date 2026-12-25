"use client";
import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { MessageCircleQuestion, ChevronRight } from "lucide-react";

export const guide = [
  [
    [
      "How do I start a review?",
      "Upload a policy in Documents. Once it is indexed, open Compliance, choose a regulatory source and enter the scope of your review.",
    ],
    [
      "পর্যালোচনা কীভাবে শুরু করব?",
      "নথি বিভাগে নীতিমালা আপলোড করুন। সূচি তৈরি হলে পরিপালন বিভাগে গিয়ে প্রযোজ্য বিধি বেছে নিন এবং কী যাচাই করবেন তা লিখুন।",
    ],
  ],
  [
    [
      "Which files can I upload?",
      "Upload PDF, DOCX, TXT or Markdown files up to 25 MB each. For scanned PDFs, check the extracted text against the original before relying on it.",
    ],
    [
      "কোন ধরনের ফাইল দিতে পারি?",
      "PDF, DOCX, TXT বা Markdown ফাইল দিন। প্রতিটি ফাইল সর্বোচ্চ ২৫ এমবি হতে পারে। স্ক্যান করা পিডিএফের লেখা মূল নথির সঙ্গে মিলিয়ে নিন।",
    ],
  ],
  [
    [
      "How do I check a finding?",
      "Open the finding and follow its citation. Compare the quoted passage with the source page, then approve it or record what needs to change.",
    ],
    [
      "ফলাফল কীভাবে যাচাই করব?",
      "ফলাফল খুলে তথ্যসূত্র দেখুন। উদ্ধৃত অংশটি মূল পৃষ্ঠার সঙ্গে মিলিয়ে নিন। তারপর অনুমোদন দিন বা কী সংশোধন করতে হবে তা লিখুন।",
    ],
  ],
  [
    [
      "What if evidence is missing?",
      "Request the relevant record from the control owner. For example, a review policy describes the schedule. A dated sign-off shows when the review happened.",
    ],
    [
      "প্রমাণ না পেলে কী করব?",
      "দায়িত্বপ্রাপ্ত ব্যক্তির কাছে সংশ্লিষ্ট রেকর্ড চান। যেমন, নীতিমালায় পর্যালোচনার সময়সূচি থাকে। তারিখসহ স্বাক্ষরিত নথি থেকে জানা যায় কবে পর্যালোচনা হয়েছে।",
    ],
  ],
  [
    [
      "Can I export a report?",
      "Open Assessments, select the review you need and choose Download PDF. Check the citations and approval status before sharing it.",
    ],
    [
      "প্রতিবেদন কীভাবে নামাব?",
      "মূল্যায়ন তালিকা থেকে প্রয়োজনীয় প্রতিবেদন বেছে নিয়ে পিডিএফ ডাউনলোড করুন। কাউকে পাঠানোর আগে তথ্যসূত্র ও অনুমোদনের অবস্থা দেখে নিন।",
    ],
  ],
  [
    [
      "Do I need a paid AI key?",
      "No. These answers are written in advance and run in your browser. Local document search and rule-based reviews also work without a paid model when the server is running.",
    ],
    [
      "এআই ব্যবহার করতে কি টাকা দিতে হবে?",
      "এই উত্তরগুলো আগে থেকেই লেখা আছে এবং ব্রাউজারেই চলে। সার্ভার চালু থাকলে নথি খোঁজা ও নিয়ম অনুযায়ী যাচাই করতেও কোনো পেইড এআই মডেল লাগে না।",
    ],
  ],
];

export default function QuickGuide() {
  const bn = useLanguage().language === "bn";
  const [selected, setSelected] = useState(0);
  const lang = bn ? 1 : 0;
  return (
    <div className="guide">
      <div>
        {guide.map((pair, i) => (
          <button key={i} aria-pressed={selected === i} onClick={() => setSelected(i)}>
            {pair[lang][0]}
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
      <article aria-live="polite">
        <MessageCircleQuestion size={30} />
        <small>{bn ? "জুরিসনোভা সহায়ক · পূর্বনির্ধারিত উত্তর" : "JurisNova guide · Preset answer"}</small>
        <h3>{guide[selected][lang][0]}</h3>
        <p>{guide[selected][lang][1]}</p>
      </article>
    </div>
  );
}
