variable "tenancy_ocid" {
  description = "Tenancy OCID. Used only to list availability domains."
  type        = string
}

variable "compartment_ocid" {
  description = "Compartment the whole stack lives in."
  type        = string
}

variable "region" {
  description = "OCI region. London is uk-london-1."
  type        = string
  default     = "uk-london-1"
}

variable "availability_domain_index" {
  description = "Which AD to use (0-based). London has three; try another if A1 capacity is out."
  type        = number
  default     = 0
}

variable "name" {
  description = "Prefix for every resource name."
  type        = string
  default     = "franker"
}

# ---- compute ---------------------------------------------------------------

variable "instance_shape" {
  description = <<-EOT
    VM.Standard.A1.Flex is Ampere (arm64) and Always Free eligible — the default.
    If an upstream Supabase image ever lacks an arm64 build, switch to a paid x86
    shape such as VM.Standard.E5.Flex; nothing else in this stack changes.
  EOT
  type        = string
  default     = "VM.Standard.A1.Flex"
}

variable "instance_ocpus" {
  description = "OCPUs. The Always Free A1 allowance is 4 across the whole tenancy."
  type        = number
  default     = 4
}

variable "instance_memory_gb" {
  description = "RAM in GB. The Always Free A1 allowance is 24 across the tenancy."
  type        = number
  default     = 24
}

variable "boot_volume_gb" {
  description = "Boot volume size. Free tier gives 200GB of block storage in total."
  type        = number
  default     = 60
}

variable "data_volume_gb" {
  description = "Separate volume for Postgres and Storage files, mounted at /srv/franker."
  type        = number
  default     = 100
}

variable "ssh_public_key" {
  description = "Public key that may ssh in as ubuntu."
  type        = string
}

# ---- networking ------------------------------------------------------------

variable "vcn_cidr" {
  type    = string
  default = "10.20.0.0/16"
}

variable "subnet_cidr" {
  type    = string
  default = "10.20.1.0/24"
}

variable "ssh_ingress_cidr" {
  description = <<-EOT
    Who may reach port 22. Set this to your own address (e.g. "203.0.113.4/32").
    Leaving it open to the world is the single easiest way to lose this box.
  EOT
  type        = string
}

variable "open_http_to_world" {
  description = "Allow 80/443 from anywhere. Needed for Let's Encrypt and for the app to work."
  type        = bool
  default     = true
}

# ---- application -----------------------------------------------------------

variable "domain" {
  description = <<-EOT
    Hostname the API is served on, e.g. "api.franker.school".
    Point an A record at the reserved IP this stack outputs BEFORE the first boot
    finishes, or Caddy's certificate request will fail and retry with backoff.
  EOT
  type        = string
}

variable "acme_email" {
  description = "Contact address Let's Encrypt uses for expiry warnings."
  type        = string
}

variable "supabase_ref" {
  description = <<-EOT
    Git ref of supabase/supabase to deploy. "master" is fine for the first run —
    bootstrap records the exact commit it resolved to in /srv/franker/PINNED_REF.
    Copy that SHA back in here so rebuilds are reproducible.
  EOT
  type        = string
  default     = "master"
}

variable "studio_enabled" {
  description = <<-EOT
    Run Supabase Studio. It is never published to the internet — reach it over an
    ssh tunnel: ssh -L 3000:127.0.0.1:3000 ubuntu@<ip>
  EOT
  type        = bool
  default     = true
}

variable "enable_backups" {
  description = "Nightly pg_dump to OCI Object Storage via instance principals."
  type        = bool
  default     = true
}

variable "backup_bucket" {
  description = "Object Storage bucket for dumps. Created by this stack when backups are on."
  type        = string
  default     = "franker-backups"
}

variable "backup_retention_days" {
  description = "Dumps older than this are deleted from the bucket."
  type        = number
  default     = 30
}

variable "create_iam" {
  description = <<-EOT
    Create the dynamic group and policy that let the instance write backups
    without stored credentials. Both are tenancy-level and need an admin. Turn
    this off if your tenancy restricts IAM and grant access another way.
  EOT
  type        = bool
  default     = true
}
