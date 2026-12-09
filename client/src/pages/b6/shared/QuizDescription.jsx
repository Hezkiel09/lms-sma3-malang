export default function QuizDescription({ description, className = '' }) {
  if (typeof description !== 'string' || !description.trim()) return null;

  return (
    <p className={`whitespace-pre-wrap break-words ${className}`}>
      <span className="font-semibold">Deskripsi: </span>
      {description}
    </p>
  );
}
