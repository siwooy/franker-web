output "public_ip" {
  description = "Point your domain's A record here."
  value       = oci_core_public_ip.this.ip_address
}

output "dns_record" {
  description = "The record to create before the box finishes booting."
  value       = "${var.domain}. A ${oci_core_public_ip.this.ip_address}"
}

output "ssh" {
  value = "ssh ubuntu@${oci_core_public_ip.this.ip_address}"
}

output "studio_tunnel" {
  description = "Studio is not public. Run this, then open http://localhost:3000"
  value       = "ssh -N -L 3000:127.0.0.1:3000 ubuntu@${oci_core_public_ip.this.ip_address}"
}

output "api_url" {
  description = "VITE_SUPABASE_URL for the web app."
  value       = "https://${var.domain}"
}

output "next_steps" {
  value = <<-EOT
    1. create the DNS A record above and wait for it to resolve
    2. watch the host come up:  ssh ubuntu@${oci_core_public_ip.this.ip_address} \
         'tail -f /var/log/cloud-init-output.log'   (done when /srv/franker/.cloud-init-done exists)
    3. push and start the stack, from infra/:  ./scripts/deploy.sh
    4. read the generated keys:  ssh ubuntu@${oci_core_public_ip.this.ip_address} \
         'sudo /srv/franker/scripts/print-keys.sh'
    5. put the url + anon key into the web app's .env when the client is migrated
  EOT
}
