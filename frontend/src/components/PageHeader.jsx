export default function PageHeader({ title, description, children }) {
  return (
    <header className="page-header">
      <div>
        <h2 id={`${title.toLowerCase().replaceAll(' ', '-')}-title`}>
          {title}
        </h2>
        {description && <p className="page-description">{description}</p>}
      </div>
      <div className="page-actions">{children}</div>
    </header>
  )
}
